import "server-only";
import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedUser } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { dailyClosingSchema } from "@/lib/daily-closing-validation";

function dayRange(value:string){
 const start=new Date(`${value}T00:00:00.000Z`);
 const endExclusive=new Date(start.getTime()+24*60*60*1000);
 return {start,endExclusive};
}
async function metrics(tx:Prisma.TransactionClient|typeof prisma,businessDate:string){
 const {start,endExclusive}=dayRange(businessDate);
 const [sales,items,payments,expenses,cashSessions,refunds]=await Promise.all([
  tx.sale.aggregate({where:{createdAt:{gte:start,lt:endExclusive}},_sum:{total:true},_count:{_all:true}}),
  tx.saleItem.aggregate({where:{sale:{createdAt:{gte:start,lt:endExclusive}}},_sum:{quantity:true}}),
  tx.payment.groupBy({by:["method"],where:{sale:{createdAt:{gte:start,lt:endExclusive}}},_sum:{amount:true}}),
  tx.expense.aggregate({where:{expenseDate:{gte:start,lt:endExclusive}},_sum:{amount:true}}),
  tx.cashSession.aggregate({where:{openedAt:{gte:start,lt:endExclusive}},_sum:{openingFloat:true}}),
  tx.refund.groupBy({by:["refundMethod"],where:{status:"COMPLETED",processedAt:{gte:start,lt:endExclusive}},_sum:{amount:true}}),
 ]);
 const payment=(method:"CASH"|"TMONEY"|"FLOOZ")=>payments.find(p=>p.method===method)?._sum.amount??new Decimal(0);
 const cashRefund=refunds.filter(r=>r.refundMethod==="CASH").reduce((s,r)=>s.plus(r._sum.amount??0),new Decimal(0));
 const cashExpense=await tx.expense.aggregate({where:{expenseDate:{gte:start,lt:endExclusive},paymentMethod:"CASH"},_sum:{amount:true}});
 const cash=payment("CASH"),tmoney=payment("TMONEY"),flooz=payment("FLOOZ");
 const refundTotal=refunds.reduce((sum,r)=>sum.plus(r._sum.amount??0),new Decimal(0));
 const opening=cashSessions._sum.openingFloat??new Decimal(0);
 const expenseTotal=expenses._sum.amount??new Decimal(0);
 return {
  salesTotal:(sales._sum.total??new Decimal(0)).toString(),
  transactionCount:sales._count._all,
  quantitySold:(items._sum.quantity??new Decimal(0)).toString(),
  cashTotal:cash.toString(),tmoneyTotal:tmoney.toString(),floozTotal:flooz.toString(),
  expenseTotal:expenseTotal.toString(),
  refundTotal:refundTotal.toString(),
  expectedCash:opening.plus(cash).minus(cashExpense._sum.amount??new Decimal(0)).minus(cashRefund).toString(),
 };
}
export async function getDailyClosingOverview(date:string){
 const values=await metrics(prisma,date);
 const closing=await prisma.dailyClosing.findUnique({where:{businessDate:new Date(`${date}T00:00:00.000Z`)},include:{closedBy:{select:{fullName:true}},correctedBy:{select:{fullName:true}}}});
 return {
  ...values,
  closing:closing?{
   id:closing.id,status:closing.status,businessDate:closing.businessDate,
   salesTotal:closing.salesTotal.toString(),transactionCount:closing.transactionCount,
   quantitySold:closing.quantitySold.toString(),cashTotal:closing.cashTotal.toString(),
   tmoneyTotal:closing.tmoneyTotal.toString(),floozTotal:closing.floozTotal.toString(),
   expenseTotal:closing.expenseTotal.toString(),refundTotal:closing.refundTotal.toString(),expectedCash:closing.expectedCash.toString(),
   countedCash:closing.countedCash.toString(),variance:closing.variance.toString(),
   closedBy:closing.closedBy.fullName,closedAt:closing.closedAt,
   correctionReason:closing.correctionReason,correctedBy:closing.correctedBy?.fullName??null,
  }:null,
 };
}
export async function submitDailyClosing(actor:AuthenticatedUser,input:unknown){
 const parsed=dailyClosingSchema.safeParse(input);
 if(!parsed.success)throw new Error(parsed.error.issues[0]?.message??"Clôture invalide.");
 const businessDate=new Date(`${parsed.data.businessDate}T00:00:00.000Z`);
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(741290442::bigint)`;
  const existing=await tx.dailyClosing.findUnique({where:{businessDate}});
  const endExclusive=new Date(businessDate.getTime()+24*60*60*1000);
  const openSessions=await tx.cashSession.count({where:{status:"OPEN",openedAt:{lt:endExclusive}}});
  if(openSessions>0)throw new Error("Fermez toutes les sessions de caisse ouvertes avant la clôture journalière.");
  const current=await metrics(tx,parsed.data.businessDate);
  const counted=new Decimal(parsed.data.countedCash);
  const expectedCash=new Decimal(current.expectedCash);
  if(expectedCash.isNegative())throw new Error("Le solde théorique d’espèces est négatif. Vérifiez les dépenses et remboursements en espèces avant la clôture.");
  const variance=counted.minus(expectedCash);
  if(parsed.data.action==="CLOSE"){
   if(existing)throw new Error("Cette journée est déjà clôturée. Utilisez la correction autorisée.");
   const closing=await tx.dailyClosing.create({
    data:{
     businessDate,salesTotal:current.salesTotal,transactionCount:current.transactionCount,
     quantitySold:current.quantitySold,cashTotal:current.cashTotal,tmoneyTotal:current.tmoneyTotal,
     floozTotal:current.floozTotal,expenseTotal:current.expenseTotal,refundTotal:current.refundTotal,expectedCash:current.expectedCash,
     countedCash:counted,variance,closedById:actor.id,
    },
   });
   await tx.auditLog.create({data:{actorId:actor.id,action:"DAILY_CLOSING_CREATED",entityType:"DailyClosing",entityId:closing.id,afterState:{businessDate:parsed.data.businessDate,expectedCash:current.expectedCash,countedCash:counted.toString(),variance:variance.toString()}}});
   return {id:closing.id,status:closing.status,expectedCash:current.expectedCash,countedCash:counted.toString(),variance:variance.toString()};
  }
  if(!existing||existing.status!=="CLOSED")throw new Error("Seule une clôture existante non corrigée peut être corrigée.");
  const updated=await tx.dailyClosing.update({
   where:{id:existing.id},
   data:{
    status:"CORRECTED",salesTotal:current.salesTotal,transactionCount:current.transactionCount,
    quantitySold:current.quantitySold,cashTotal:current.cashTotal,tmoneyTotal:current.tmoneyTotal,
    floozTotal:current.floozTotal,expenseTotal:current.expenseTotal,refundTotal:current.refundTotal,expectedCash:current.expectedCash,
    countedCash:counted,variance,correctedById:actor.id,correctedAt:new Date(),correctionReason:parsed.data.reason,
   },
  });
  await tx.auditLog.create({data:{actorId:actor.id,action:"DAILY_CLOSING_CORRECTED",entityType:"DailyClosing",entityId:updated.id,beforeState:{countedCash:existing.countedCash.toString(),variance:existing.variance.toString()},afterState:{countedCash:counted.toString(),variance:variance.toString(),reason:parsed.data.reason}}});
  return {id:updated.id,status:updated.status,expectedCash:current.expectedCash,countedCash:counted.toString(),variance:variance.toString()};
 });
}
