import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../../chatgpt-auth";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{key:string}>}){
 const {key}=await params;
 if(!/^[a-f0-9-]{36}\.(jpg|png|webp|avif)$/.test(key)||!env.BUCKET||!env.DB)return new Response("Not found",{status:404});
 const user=await getChatGPTUser();
 const owner=user&&await env.DB.prepare("SELECT id FROM agency_settings WHERE id='agency' AND owner_id=?").bind(user.userId).first();
 if(!owner){const visible=await env.DB.prepare("SELECT p.id FROM listing_photos p JOIN listings l ON p.listing_id=l.id WHERE p.url=? AND l.status='Published' LIMIT 1").bind("/api/photos/"+key).first();if(!visible)return new Response("Not found",{status:404});}
 const photo=await env.BUCKET.get(key);if(!photo)return new Response("Not found",{status:404});
 const headers=new Headers();photo.writeHttpMetadata(headers);headers.set("Cache-Control","private, no-store");headers.set("X-Content-Type-Options","nosniff");return new Response(photo.body,{headers});
}
