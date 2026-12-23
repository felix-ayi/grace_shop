import { NextResponse } from "next/server";
import { isSameOrigin } from "@/server/auth/env";
import { requireApiPermission } from "@/server/auth/dal";
import { getDailyClosingOverview, submitDailyClosing } from "@/server/services/daily-closing-service";

export async function GET(request:Request){
 try{await requireApiPermission("cash:close");const url=new URL(request.url);const date=url.searchParams.get("date")??new Date().toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return NextResponse.json({error:"Date invalide."},{status:400});return NextResponse.json(await getDailyClosingOverview(date));}
 catch(error){return apiError(error);}
}
export async function POST(request:Request){
 if(!isSameOrigin(request))return NextResponse.json({error:"Origine de requête non autorisée."},{status:403});
 try{const actor=await requireApiPermission("cash:close");return NextResponse.json(await submitDailyClosing(actor,await request.json()),{status:201});}
 catch(error){return apiError(error);}
}
function apiError(error:unknown){
 if(typeof error==="object"&&error!==null&&"name"in error){
  if(error.name==="AuthenticationRequiredError")return NextResponse.json({error:"Session requise."},{status:401});
  if(error.name==="AuthorizationDeniedError")return NextResponse.json({error:"Accès refusé."},{status:403});
 }
 const message=error instanceof Error?error.message:"Clôture impossible.";
 return NextResponse.json({error:message},{status:/invalide|obligatoire|déjà clôturée|existante|corrigée|journée|négatif|fermez|sessions/i.test(message)?400:500});
}
