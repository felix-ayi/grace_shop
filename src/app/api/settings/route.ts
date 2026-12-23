import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { getShopSettings, updateShopSettings } from "@/server/services/settings-service";

export async function GET(){
 try{await requireApiPermission("settings:manage");return NextResponse.json(await getShopSettings());}
 catch(error){return apiError(error);}
}
export async function PATCH(request:Request){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{const actor=await requireApiPermission("settings:manage");return NextResponse.json(await updateShopSettings(actor,await request.json()));}
 catch(error){return apiError(error);}
}
function apiError(error:unknown){
 if(typeof error==="object"&&error!==null&&"name"in error){
  if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
  if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
 }
 const message=error instanceof Error?error.message:"Paramètres indisponibles.";
 return NextResponse.json({error:message},{status:/invalide|compris|initialisés|au moins/i.test(message)?400:500});
}
