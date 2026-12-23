import { NextResponse } from "next/server";
import { requireApiPermission } from "@/server/auth/dal";
import { listAuditEvents } from "@/server/services/audit-service";
export async function GET(){
 try{await requireApiPermission("audit:read");return NextResponse.json({events:await listAuditEvents()});}
 catch(error){
  if(typeof error==="object"&&error!==null&&"name"in error){
   if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
   if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
  }
  return NextResponse.json({error:"Journal d’audit indisponible."},{status:500});
 }
}
