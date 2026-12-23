import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { listInventoryHistory, performInventory } from "@/server/services/inventory-service";

export async function GET(){
 try{await requireApiPermission("stock:read");return NextResponse.json({history:await listInventoryHistory()});}
 catch(error){return apiError(error);}
}
export async function POST(request:Request){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{const actor=await requireApiPermission("stock:manage");return NextResponse.json(await performInventory(actor,await request.json()),{status:201});}
 catch(error){return apiError(error);}
}
function apiError(error:unknown){
 if(typeof error==="object"&&error!==null&&"name"in error){
  if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
  if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
 }
 const message=error instanceof Error?error.message:"Inventaire impossible.";
 return NextResponse.json({error:message},{status:/invalide|introuvable|archivé|quantité|obligatoire|une seule fois/i.test(message)?400:500});
}
