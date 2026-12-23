import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { inventorySchema } from "@/lib/inventory-validation";

async function serializable<T>(work:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
 for(let attempt=0;;attempt++){
  try{return await prisma.$transaction(work,{isolationLevel:"Serializable"});}
  catch(error){
   const retryable=typeof error==="object"&&error!==null&&"code"in error&&error.code==="P2034";
   if(!retryable||attempt>=2)throw error;
   await new Promise(resolve=>setTimeout(resolve,50*(attempt+1)));
  }
 }
}
export async function listInventoryProducts(){
 const products=await prisma.product.findMany({
  where:{isActive:true,archivedAt:null},
  select:{id:true,name:true,reference:true,unit:true,quantityOnHand:true,alertThreshold:true,category:{select:{name:true}}},
  orderBy:{name:"asc"},
 });
 return products.map(p=>({id:p.id,name:p.name,reference:p.reference,unit:p.unit,quantityOnHand:p.quantityOnHand.toString(),alertThreshold:p.alertThreshold.toString(),category:p.category.name}));
}
export async function listInventoryHistory(limit=30){
 const sessions=await prisma.inventorySession.findMany({
  take:limit,orderBy:{countedAt:"desc"},
  include:{createdBy:{select:{fullName:true}},items:{include:{product:{select:{name:true,reference:true,unit:true}}}}},
 });
 return sessions.map(s=>{
  const variance=s.items.reduce((sum,item)=>sum.plus(item.variance),new Decimal(0));
  return {id:s.id,reason:s.reason,countedAt:s.countedAt,createdBy:s.createdBy.fullName,itemCount:s.items.length,changedCount:s.items.filter(i=>!i.variance.isZero()).length,variance:variance.toString(),items:s.items.map(i=>({product:i.product.name,reference:i.product.reference,unit:i.product.unit,systemQuantity:i.systemQuantity.toString(),countedQuantity:i.countedQuantity.toString(),variance:i.variance.toString()}))};
 });
}
export async function performInventory(actor:AuthenticatedUser,input:unknown){
 const parsed=inventorySchema.safeParse(input);
 if(!parsed.success)throw new Error(parsed.error.issues[0]?.message??"Inventaire invalide.");
 return serializable(async tx=>{
  const session=await tx.inventorySession.create({data:{createdById:actor.id,reason:parsed.data.reason}});
  let changedCount=0;let totalVariance=new Decimal(0);
  const ordered=[...parsed.data.items].sort((a,b)=>a.productId.localeCompare(b.productId));
  for(const item of ordered){
   await tx.$queryRaw\`SELECT "id" FROM "Product" WHERE "id" = \${item.productId}::uuid FOR UPDATE\`;
   const product=await tx.product.findUnique({where:{id:item.productId}});
   if(!product||!product.isActive||product.archivedAt)throw new Error("Un produit de l’inventaire est introuvable ou archivé.");
   const systemQuantity=product.quantityOnHand;
   const counted=new Decimal(item.countedQuantity);
   const variance=counted.minus(systemQuantity);
   await tx.inventoryItem.create({data:{inventorySessionId:session.id,productId:product.id,systemQuantity,countedQuantity:counted,variance}});
   if(variance.isZero())continue;
   changedCount++;totalVariance=totalVariance.plus(variance);
   await tx.product.update({where:{id:product.id},data:{quantityOnHand:counted}});
   await tx.stockMovement.create({
    data:{productId:product.id,createdById:actor.id,type:"ADJUSTMENT",quantity:variance.abs(),stockBefore:systemQuantity,stockAfter:counted,unitCost:product.purchasePrice,reason:"Inventaire "+session.id+": "+parsed.data.reason},
   });
   if(counted.lte(product.alertThreshold)){
    const recipients=await tx.user.findMany({where:{status:"ACTIVE",role:{permissions:{some:{permission:{key:"stock:manage"}}}}},select:{id:true}});
    if(recipients.length)await tx.notification.createMany({data:recipients.map(user=>({userId:user.id,type:counted.isZero()?"OUT_OF_STOCK" as const:"LOW_STOCK" as const,title:counted.isZero()?"Rupture de stock":"Stock faible",message:product.name+(counted.isZero()?" est en rupture après inventaire.":" reste sous son seuil après inventaire."),entityType:"Product",entityId:product.id}))});
   }
  }
  await tx.auditLog.create({data:{actorId:actor.id,action:"STOCK_INVENTORY_COMPLETED",entityType:"InventorySession",entityId:session.id,afterState:{reason:parsed.data.reason,itemCount:parsed.data.items.length,changedCount,totalVariance:totalVariance.toString()}}});
  return {sessionId:session.id,changedCount,totalVariance:totalVariance.toString()};
 });
}
