import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { updateManagedUser } from "@/server/services/user-service";

type Context={params:Promise<{userId:string}>};
export async function PATCH(request:Request,{params}:Context){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{
  const actor=await requireApiPermission("users:manage");const {userId}=await params;
  return NextResponse.json(await updateManagedUser(actor,userId,await request.json()));
 }catch(error){return apiError(error);}
}
function apiError(error:unknown){
 if(typeof error==="object"&&error!==null&&"name"in error){
  if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
  if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
 }
 const message=error instanceof Error?error.message:"Modification impossible.";
 return NextResponse.json({error:message},{status:/introuvable|impossible|dernière|administratrice|droits/i.test(message)?400:500});
}
