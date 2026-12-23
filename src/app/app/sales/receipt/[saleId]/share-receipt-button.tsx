"use client";
import { MessageCircle } from "lucide-react";

export default function ShareReceiptButton({shopName,receiptNumber,total}:{shopName:string;receiptNumber:string;total:string}){
 const message=\`\${shopName}
Reçu de vente n° \${receiptNumber}
Total : \${total} FCFA
Merci de votre confiance.\`;
 const url=\`https://wa.me/?text=\${encodeURIComponent(message)}\`;
 return <button className="receipt-share-button" type="button" onClick={()=>window.open(url,"_blank","noopener,noreferrer")}><MessageCircle size={16}/>Partager sur WhatsApp</button>;
}
