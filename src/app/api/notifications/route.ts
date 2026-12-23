import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { listNotifications, markNotificationsRead } from "@/server/services/notification-service";

export async function GET(){try{const actor=await requireApiPermission("notifications:read");return NextResponse.json(await listNotifications(actor));}catch(error){return apiError(error);}}
export async function PATCH(request:Request){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{const actor=await requireApiPermission("notifications:read");return NextResponse.json(await markNotificationsRead(actor,await request.json()));}
 catch(error){return apiError(error);}
}
function apiError(error:unknown){
 if(typeof error==="object"&&error!==null&&"name"in error){
  if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
  if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
 }
 const message=error instanceof Error?error.message:"Notifications indisponibles.";
 return NextResponse.json({error:message},{status:/invalide/i.test(message)?400:500});
}
