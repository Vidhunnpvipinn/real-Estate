export type Listing = { id:string; title:string; location:string; type:string; purpose:string; price:number; beds:number; baths:number; area:number; description:string; featured:boolean; status:string; photos:string[] };
export type Agency = {name:string;phone:string;tagline:string};
export const DEFAULT_AGENCY: Agency = {name:"Estate & Co.",phone:"",tagline:"Distinctive spaces. Exceptional living."};
export const TYPES = ["Villa","Apartment","House","Land","Commercial"];
export const DEMO: Listing[] = [
  {id:"EC-101",title:"The Palm House",location:"Kakkanad, Kochi",type:"Villa",purpose:"Buy",price:24500000,beds:4,baths:4,area:3200,description:"A serene contemporary villa surrounded by tropical greenery, with open-plan living, generous interiors and a private landscaped garden. Designed for relaxed coastal living.",featured:true,status:"Published",photos:["/properties/palm.webp"]},
  {id:"EC-102",title:"Marina Sky Residence",location:"Marine Drive, Kochi",type:"Apartment",purpose:"Buy",price:18500000,beds:3,baths:3,area:2150,description:"An elegant waterfront residence with expansive views, light-filled spaces and carefully considered modern finishes.",featured:true,status:"Published",photos:["/properties/marina.webp"]},
  {id:"EC-103",title:"Willow Creek Villa",location:"Panampilly Nagar, Kochi",type:"House",purpose:"Buy",price:16500000,beds:4,baths:3,area:2800,description:"A refined independent home nestled in a quiet, leafy neighborhood, offering warm materials, generous family spaces and wonderful natural light.",featured:false,status:"Published",photos:["/properties/willow.webp"]},
  {id:"EC-104",title:"The Ivory Apartment",location:"Edappally, Kochi",type:"Apartment",purpose:"Rent",price:45000,beds:3,baths:2,area:1600,description:"A bright, sophisticated apartment with a spacious living room and thoughtfully appointed interiors in a well-connected neighborhood.",featured:false,status:"Published",photos:["/properties/ivory.webp"]},
  {id:"EC-105",title:"Greenfield Estate Plot",location:"Thrippunithura, Kochi",type:"Land",purpose:"Buy",price:8500000,beds:0,baths:0,area:4356,description:"A generous green residential plot offering space for a bespoke home in a peaceful, naturally beautiful setting.",featured:false,status:"Published",photos:["/properties/greenfield.webp"]},
  {id:"EC-106",title:"The Axis Business Centre",location:"Infopark, Kochi",type:"Commercial",purpose:"Rent",price:95000,beds:0,baths:2,area:2400,description:"An impressive contemporary commercial space with a professional setting, excellent natural light and convenient access to Kochi’s business district.",featured:false,status:"Published",photos:["/properties/axis.webp"]},
];
export function priceLabel(p:number,purpose:string) { 
  if (p>=10000000) return "₹"+(p/10000000).toLocaleString("en-IN",{maximumFractionDigits:2})+" Cr"+(purpose==="Rent"?"/mo":"");
  if(p>=100000) return "₹"+(p/100000).toLocaleString("en-IN",{maximumFractionDigits:2})+" L"+(purpose==="Rent"?"/mo":"");
  return "₹"+p.toLocaleString("en-IN")+(purpose==="Rent"?"/mo":"");
}
