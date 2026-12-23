import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { revokeManagedSessions } from "@/server/services/user-service";

type Context={params:Promise<{userId:string}>};
export async function POST(request:Request,{params}:Context){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{const actor=await requireApiPermission("users:manage");const {userId}=await params;return NextResponse.json(await revokeManagedSessions(actor,userId));}
 catch(error){
  if(typeof error==="object"&&error!==null&&"name"in error){
   if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
   if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
  }
  const message=error instanceof Error?error.message:"Révocation impossible.";
  return NextResponse.json({error:message},{status:/introuvable/i.test(message)?404:500});
 }
}
