import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { DEFAULT_AGENCY, DEMO, TYPES, type Listing } from "../../../lib/estate";
export const dynamic = "force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
function db(){if(!env.DB) throw new Error("Database is not configured");return env.DB;}
type SettingsRow={id:string;owner_id:string;name:string;phone:string;tagline:string};
type PropertyRow={id:string;title:string;location:string;type:string;purpose:string;price:number;beds:number;baths:number;area:number;description:string;featured:number;status:string;created_at:number;updated_at:number};
type PhotoRow={id:string;listing_id:string;url:string;position:number};
async function settings(){return db().prepare("SELECT * FROM agency_settings WHERE id = 'agency'").first<SettingsRow>();}
async function rows(admin:boolean) {
 const [r,p] = await db().batch([db().prepare("SELECT * FROM listings "+(admin?"":"WHERE status='Published' ")+"ORDER BY featured DESC, created_at DESC"),db().prepare("SELECT * FROM listing_photos ORDER BY position ASC")]);
 const map=new Map<string,string[]>();for(const photo of p.results as unknown as PhotoRow[]){const a=map.get(photo.listing_id)||[];a.push(photo.url);map.set(photo.listing_id,a);}
 return (r.results as unknown as PropertyRow[]).map(x=>({id:x.id,title:x.title,location:x.location,type:x.type,purpose:x.purpose,price:x.price,beds:x.beds,baths:x.baths,area:x.area,description:x.description,featured:!!x.featured,status:x.status,photos:map.get(x.id)||[]}));
}
export async function GET(req:Request){
 try {
  const user=await getChatGPTUser();const s=await settings();const isOwner=!!(user&&s&&user.userId===s.owner_id);
  const admin=new URL(req.url).searchParams.get("admin")==="1";
  if(admin && !isOwner && s) return json({error:"Only the agency owner can manage properties."},403);
  return json({listings:s?await rows(admin&&isOwner):DEMO,agency:s?{name:s.name,phone:s.phone,tagline:s.tagline}:DEFAULT_AGENCY,isOwner,signedIn:!!user,unclaimed:!s,demo:!s});
 }catch(e){console.error(e);return json({error:"Unable to load the property database."},503);}
}
function insertListing(p:Listing,now:number){
 return db().prepare("INSERT INTO listings (id,title,location,type,purpose,price,beds,baths,area,description,featured,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,location=excluded.location,type=excluded.type,purpose=excluded.purpose,price=excluded.price,beds=excluded.beds,baths=excluded.baths,area=excluded.area,description=excluded.description,featured=excluded.featured,status=excluded.status,updated_at=excluded.updated_at").bind(p.id,p.title,p.location,p.type,p.purpose,p.price,p.beds,p.baths,p.area,p.description,p.featured?1:0,p.status,now,now);
}
function photoStatements(p:Listing){return p.photos.map((url,position)=>db().prepare("INSERT INTO listing_photos (id,listing_id,url,position) VALUES (?,?,?,?)").bind(crypto.randomUUID(),p.id,url,position));}
const builtinPhotos=new Set(DEMO.flatMap(p=>p.photos));
const uploaded=(url:string)=>/^\/api\/photos\/[a-f0-9-]{36}\.(jpg|png|webp|avif)$/.test(url);
function cleanListing(v:any): Listing {
 if(!v||typeof v!=="object") throw new Error("Missing property details.");
 const str=(x:any,max:number)=>typeof x==="string"?x.trim().slice(0,max):"";
 const num=(x:any,max:number)=>{if(typeof x!=="number"||!Number.isSafeInteger(x)||x<0||x>max)throw new Error("Enter valid non-negative numbers.");return x;};
 const p:Listing={id:str(v.id,64)||"EC-"+crypto.randomUUID().slice(0,8).toUpperCase(),title:str(v.title,100),location:str(v.location,100),type:str(v.type,30),purpose:str(v.purpose,10),price:num(v.price,100000000000),beds:num(v.beds,100),baths:num(v.baths,100),area:num(v.area,100000000),description:str(v.description,3000),featured:v.featured===true,status:str(v.status,20),photos:Array.isArray(v.photos)?[...new Set<string>(v.photos.filter((x:any)=>typeof x==="string"&&(builtinPhotos.has(x)||uploaded(x))))].slice(0,12):[]};
 if(!/^EC-[a-zA-Z0-9-]{1,56}$/.test(p.id)||!p.title||!p.location||!TYPES.includes(p.type)||!["Buy","Rent"].includes(p.purpose)||!["Published","Draft","Sold","Rented"].includes(p.status)||p.price<=0||!p.description||!p.photos.length)throw new Error("Complete all required property fields and add at least one photo.");
 return p;
}
async function cleanup(urls:string[]){
 if(!env.BUCKET)return;
 for(const u of urls.filter(uploaded)){try{const found=await db().prepare("SELECT id FROM listing_photos WHERE url=? LIMIT 1").bind(u).first();if(!found)await env.BUCKET.delete(u.split("/").pop()!);}catch(e){console.error("Photo cleanup",e);}}
}
export async function POST(req:Request){
 try{
  const user=await getChatGPTUser();if(!user)return json({error:"Sign in to manage listings."},401);
  const origin=req.headers.get("origin"); if(origin && origin!==new URL(req.url).origin)return json({error:"Invalid request origin."},403);
  let s=await settings();
  if(req.headers.get("content-type")?.includes("multipart/form-data")){
   if(!s||s.owner_id!==user.userId)return json({error:"Owner access required."},403);
   if(!env.BUCKET)return json({error:"Photo storage is unavailable."},503);
   const data=await req.formData();const file=data.get("photo");
   const extensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
   if(!(file instanceof File)||!extensions[file.type]||file.size<=0||file.size>10*1024*1024)return json({error:"Upload a JPG, PNG, WebP or AVIF photo under 10 MB."},400);
   const bytes=new Uint8Array(await file.arrayBuffer());
   const sig=String.fromCharCode(...bytes.slice(0,16));
   const valid=(file.type==="image/jpeg"&&bytes[0]===255&&bytes[1]===216)||(file.type==="image/png"&&bytes[0]===137&&sig.slice(1,4)==="PNG")||(file.type==="image/webp"&&sig.startsWith("RIFF")&&sig.slice(8,12)==="WEBP")||(file.type==="image/avif"&&sig.slice(4,8)==="ftyp");
   if(!valid)return json({error:"This file does not appear to be a valid image."},400);
   const key=crypto.randomUUID()+"."+extensions[file.type];await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:file.type}});
   return json({url:"/api/photos/"+key});
  }
  const body=await req.json() as any;
  if(body.action==="initialize"){
   if(s) return s.owner_id===user.userId?json({ok:true}):json({error:"This agency already has an owner."},403);
   // The private Site's authenticated owner initializes the agency before sharing it publicly.
   const now=Date.now();
   const statements=[db().prepare("INSERT INTO agency_settings (id,owner_id,name,phone,tagline) VALUES ('agency',?,?,?,?)").bind(user.userId,DEFAULT_AGENCY.name,"",DEFAULT_AGENCY.tagline)];
   for(const [i,p] of DEMO.entries()) statements.push(insertListing(p,now-i),...photoStatements(p));
   try{await db().batch(statements);}catch(err){s=await settings();if(s?.owner_id===user.userId)return json({ok:true});throw err;}
   return json({ok:true});
  }
  if(!s||s.owner_id!==user.userId)return json({error:"Only the agency owner can perform this action."},403);
  if(body.action==="settings"){
   const name=typeof body.name==="string"?body.name.trim().slice(0,80):"";
   const phone=typeof body.phone==="string"?body.phone.replace(/[\s+()-]/g,""):"";
   const tagline=typeof body.tagline==="string"?body.tagline.trim().slice(0,120):"";
   if(!name||!tagline|| (phone&&!/^\d{8,15}$/.test(phone)))return json({error:"Enter an agency name, tagline and a valid international WhatsApp number."},400);
   await db().prepare("UPDATE agency_settings SET name=?,phone=?,tagline=? WHERE id='agency' AND owner_id=?").bind(name,phone,tagline,user.userId).run();return json({ok:true});
  }
  if(body.action==="save"){
   const p=cleanListing(body.listing);
   for(const u of p.photos.filter(uploaded)){if(!await env.BUCKET?.head(u.split("/").pop()!))return json({error:"An uploaded photo could not be found."},400);}
   const old=await db().prepare("SELECT url FROM listing_photos WHERE listing_id=?").bind(p.id).all<{url:string}>();
   await db().batch([insertListing(p,Date.now()),db().prepare("DELETE FROM listing_photos WHERE listing_id=?").bind(p.id),...photoStatements(p)]);
   await cleanup(old.results.map(x=>x.url).filter(u=>!p.photos.includes(u)));
   return json({ok:true,id:p.id});
  }
  if(body.action==="delete"){
   if(typeof body.id!=="string")return json({error:"Invalid property ID."},400);
   const old=await db().prepare("SELECT url FROM listing_photos WHERE listing_id=?").bind(body.id).all<{url:string}>();
   await db().batch([db().prepare("DELETE FROM listing_photos WHERE listing_id=?").bind(body.id),db().prepare("DELETE FROM listings WHERE id=?").bind(body.id)]);
   await cleanup(old.results.map(x=>x.url));return json({ok:true});
  }
  if(body.action==="discardPhotos"){if(Array.isArray(body.urls))await cleanup(body.urls.filter((x:any)=>typeof x==="string").slice(0,12));return json({ok:true});}
  return json({error:"Unknown action."},400);
 }catch(e){console.error(e);return json({error:e instanceof Error&&/required|valid|details/.test(e.message)?e.message:"Unable to save. Please try again."},500);}
}
