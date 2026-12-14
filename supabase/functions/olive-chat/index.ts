// @ts-nocheck
const ALLOWED_ORIGINS=new Set(["https://tanshi2003.github.io","http://localhost:3000","http://localhost:8081","http://localhost:19006"]);
const MAX_CATALOG=1200,MAX_HISTORY=12,MAX_MESSAGE=1400,MODEL_DEFAULT="gemini-3.5-flash-lite";
const rateBuckets=new Map();
function json(payload,status=200,headers={}){return new Response(JSON.stringify(payload),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}})}
function corsHeaders(origin){if(!origin)return{};const local=/^http:\/\/localhost(?::\d+)?$/i.test(origin);if(!ALLOWED_ORIGINS.has(origin)&&!local)return null;return{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Accept","Access-Control-Max-Age":"86400","Vary":"Origin"}}
function modelName(){const v=String(Deno.env.get("GEMINI_MODEL")||MODEL_DEFAULT).trim();return/^[a-zA-Z0-9._-]{3,100}$/.test(v)?v:MODEL_DEFAULT}
function normalise(v){return String(v||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ")}
const STOP=new Set(["a","an","the","i","me","my","we","us","you","your","please","pls","plz","can","could","would","will","want","wanna","like","love","get","give","bring","make","put","add","order","include","send","need","have","having","some","any","of","for","to","in","into","on","from","with","and","or","also","cart","bag","menu","dish","dishes","food","item","items","it","this","that","them","those","same","both","one","two","three","four","five","six","seven","eight","nine","ten","single","double","portion","under","below","less","than","rupees","rs"]);
function editDistance(a,b){const d=Array.from({length:a.length+1},()=>new Array(b.length+1).fill(0));for(let i=0;i<=a.length;i++)d[i][0]=i;for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){const c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
function tokenSimilarity(a,b){if(a===b)return 1;if(!a||!b)return 0;if(a.length>=4&&b.startsWith(a))return .91;if(b.length>=4&&a.startsWith(b))return .88;if(Math.min(a.length,b.length)<3)return 0;return Math.max(0,1-editDistance(a,b)/Math.max(a.length,b.length))}
function queryTokens(s){return normalise(s).split(" ").filter(t=>t.length>1&&!STOP.has(t)&&!/^\d+$/.test(t))}
function splitMentions(s){return String(s||"").split(/[,;\n]|\bplus\b|\band\b/i).map(x=>x.trim()).filter(Boolean).slice(0,8)}
function rankCandidates(query,catalog){
 const q=queryTokens(query);if(!q.length)return[];
 const out=[];
 for(const d of catalog){
  const names=normalise(d.name).split(" ").filter(Boolean),extra=normalise((d.keywords||"")+" "+(d.aliases||"")).split(" ").filter(Boolean);
  let total=0,covered=0;
  for(const term of q){let best=0;for(const token of names)best=Math.max(best,tokenSimilarity(term,token));for(const token of extra)best=Math.max(best,tokenSimilarity(term,token)*.92);if(best>=.55)covered++;total+=best}
  const coverage=covered/q.length,average=total/q.length,exact=normalise(d.name).includes(normalise(query));
  const score=exact?1:average*(.72+.28*coverage);
  if(score>=.48&&coverage>=.5)out.push({...d,matchScore:Number(score.toFixed(3))});
 }
 return out.sort((a,b)=>b.matchScore-a.matchScore||String(a.name).localeCompare(String(b.name))).slice(0,10);
}
function filtersFor(text,catalog=[]){
 const t=normalise(text),f={diet:null,maxPrice:null,category:null,spicy:false};
 if(/\b(non veg|nonveg|non vegetarian|nonvegetarian)\b/.test(t))f.diet="nonveg";
 else if(/\b(vegan|vegetarian|veg)\b/.test(t))f.diet="veg";
 const m=String(text||"").match(/(?:under|below|less than|within|budget(?: of)?|upto|up to)\s*(?:₹|rs\.?\s*)?(\d{2,5})/i);
 if(m)f.maxPrice=Number(m[1]);
 const words=t.split(" ");
 const categories=[...new Set(catalog.map(d=>String(d.cat||"").trim()).filter(Boolean))];
 const exact=categories.find(cat=>normalise(cat)&&t.includes(normalise(cat)));
 if(exact)f.category=exact;
 else{
  const aliases=[
   ["breakfast","Breakfast & Brunch"],["brunch","Breakfast & Brunch"],
   ["dessert","Desserts & Bakery"],["desserts","Desserts & Bakery"],["sweet","Desserts & Bakery"],["sweets","Desserts & Bakery"],["bakery","Desserts & Bakery"],
   ["drink","Drinks"],["beverage","Drinks"],["juice","Drinks"],
   ["soup","Soups"],["starter","Snacks & Starters"],["snack","Snacks & Starters"],
   ["platter","Combos & Platters"],["combo","Combos & Platters"],
   ["bowl","Healthy & Bowls"],["healthy","Healthy & Bowls"],
   ["chinese","Chinese & Asian"],["asian","Chinese & Asian"],
   ["italian","Italian"],["mexican","Mexican"],["indian","Indian"]
  ];
  const hit=aliases.find(([word])=>words.includes(word));
  if(hit&&categories.includes(hit[1]))f.category=hit[1];
 }
 f.spicy=/\b(spicy|fiery|chilli|chili|schezwan|peri peri|chatpata|chatpate|teekha|tikha|masaledar|mirchi)\b/.test(t)||/(चटपटा|तीखा|मसालेदार|मिर्च|स्पाइसी)/u.test(String(text||""));
 return f;
}
function retrieve(message,catalog,history){
 const userTurns=(history||[]).filter(x=>x.role==="user");
 const assistantTurns=(history||[]).filter(x=>x.role==="model");
 const current=normalise(message);
 const showMore=/^(show more|show me more|more options|more dishes|see more|another few|more please|more of these)$/.test(current);
 const affirmative=/^(yes|yeah|yep|yup|sure|okay|ok|please|go ahead|do it|sounds good|absolutely)$/.test(current);
 const previousUser=userTurns.length>1?userTurns[userTurns.length-2]?.parts?.[0]?.text:"";
 const previousAssistantText=assistantTurns.slice(-3).map(x=>x.parts?.[0]?.text||"").join(" ");
 const browseOffer=affirmative&&/show you|show .*options|suggestions|recommendations|like me to (find|show|suggest)/.test(normalise(previousAssistantText));
 const searchText=(showMore||browseOffer)&&previousUser?previousUser:message;
 const groups=[];
 for(const mention of splitMentions(searchText)){
  const matches=rankCandidates(mention,catalog);
  if(matches.length)groups.push({mention,matches:matches.slice(0,6)});
 }
 const chosen=new Map();
 for(const group of groups)for(const dish of group.matches){
  const existing=chosen.get(dish.id);
  if(!existing||dish.matchScore>existing.matchScore)chosen.set(dish.id,dish);
 }
 const followup=affirmative||(!showMore&&/\b(add|put|include|order|get|those|them|that|same|both|one|two)\b/.test(current));
 const previouslyDisplayed=new Set();
 if(showMore){
  for(const dish of catalog){
   const name=normalise(dish.name);
   if(name.length>3&&normalise(previousAssistantText).includes(name))previouslyDisplayed.add(dish.id);
  }
 }
 if(followup&&previousAssistantText){
  for(const dish of catalog){
   const name=normalise(dish.name);
   if(name.length>3&&normalise(previousAssistantText).includes(name)&&!chosen.has(dish.id)){
    const candidate={...dish,matchScore:1};
    chosen.set(dish.id,candidate);
    groups.push({mention:"previously discussed "+dish.name,matches:[candidate]});
   }
  }
 }
 const filters=filtersFor(searchText,catalog);
 const hasFilters=Boolean(filters.diet||filters.maxPrice!==null||filters.category||filters.spicy);
 const foodIntent=/\b(food|eat|eating|hungry|hunger|craving|snack|snacks|dish|dishes|recommend|suggest|something|anything|khana|khaana|khau|khaun|bhook|bhookh|kuch|chatpata|chatpate|teekha|tikha|masaledar|nashta)\b/.test(current)||/(खाना|खाऊँ|खाऊ|भूख|कुछ|चटपटा|नाश्ता|सुझाव|खाने)/u.test(String(message||""));
 if(hasFilters){
  let filtered=catalog.filter(dish=>{
   if(filters.diet&&dish.diet!==filters.diet)return false;
   if(filters.maxPrice!==null&&Number(dish.price)>filters.maxPrice)return false;
   if(filters.category&&dish.cat!==filters.category)return false;
   if(filters.spicy&&(/drink|beverage|juice|mocktail|shake|smoothie|coffee|tea|lassi|mojito|lemonade|soda|water/i.test(dish.cat+" "+dish.name+" "+dish.section+" "+dish.subcategory)||!/spicy|chilli|chili|schezwan|peri peri|tandoori|tikka|kebab|manchurian|momo/i.test(dish.name+" "+dish.desc+" "+dish.keywords)))return false;
   return true;
  }).sort((a,b)=>Number(a.price)-Number(b.price));
  if(showMore){
   const alreadyShown=new Set();
   for(const dish of catalog){
    const name=normalise(dish.name);
    if(name.length>3&&normalise(previousAssistantText).includes(name))alreadyShown.add(dish.id);
   }
   filtered=filtered.filter(dish=>!alreadyShown.has(dish.id));
  }
  for(const dish of filtered.slice(0,24))if(!chosen.has(dish.id))chosen.set(dish.id,{...dish,matchScore:.51});
 }else if(foodIntent&&!chosen.size){
  // For open-ended food requests in Hindi, Hinglish or English, give Gemini a real menu shortlist.
  for(const dish of catalog.slice(0,24))chosen.set(dish.id,{...dish,matchScore:.5});
 }
 const items=[...chosen.values()].filter(d=>!showMore||!previouslyDisplayed.has(d.id)).slice(0,36).map(d=>({
  id:d.id,name:d.name,category:d.cat,section:d.section,subcategory:d.subcategory,
  price:d.price,diet:d.diet,description:d.desc||"",image:d.image||"",available:d.available!==false,matchScore:d.matchScore
 }));
 return{
  items,
  groups:groups.map(group=>({mention:group.mention,matches:group.matches.map(d=>({id:d.id,name:d.name,price:d.price,diet:d.diet,score:d.matchScore}))})),
  hasRelevantContext:groups.length>0||hasFilters||foodIntent||showMore||browseOffer||affirmative,
  isRecommendation:hasFilters||showMore||browseOffer,
  isFollowup:followup,
  isShowMore:showMore
 };
}
function cleanCatalog(raw){
 if(!Array.isArray(raw))return[];
 return raw.slice(0,MAX_CATALOG).map(d=>({
  id:Number(d?.id),
  name:String(d?.name||"").trim().slice(0,100),
  cat:String(d?.cat||d?.category||"").trim().slice(0,50),
  cuisine:String(d?.cuisine||"").slice(0,50),
  section:String(d?.section||"").slice(0,70),
  subcategory:String(d?.subcategory||"").slice(0,60),
  price:d?.price!==null&&d?.price!==undefined&&Number.isFinite(Number(d.price))?Number(d.price):null,
  diet:["veg","nonveg","unknown"].includes(d?.diet)?d.diet:"unknown",
  desc:String(d?.desc||d?.description||"").slice(0,180),
  keywords:String(d?.keywords||"").slice(0,180),
  aliases:String(d?.aliases||"").slice(0,120),
  available:d?.available===true,
  imageStatus:String(d?.imageStatus||""),
  image:String(d?.image||d?.img||"").trim().slice(0,240)
 })).filter(d=>Number.isSafeInteger(d.id)&&d.id>0&&d.name&&d.price!==null&&d.price>=0&&d.available&&d.imageStatus==="ready"&&d.image);
}
function cleanHistory(raw){if(!Array.isArray(raw))return[];const out=[];let prev=null;for(const x of raw.slice(-MAX_HISTORY)){if(!x||!["user","model"].includes(x.role)||typeof x.text!=="string")continue;const text=x.text.trim().slice(0,MAX_MESSAGE);if(!text||x.role===prev)continue;out.push({role:x.role,parts:[{text}]});prev=x.role}while(out.length&&out[0].role==="model")out.shift();return out}
function cleanCart(raw,catalog){if(!Array.isArray(raw))return[];const map=new Map(catalog.map(d=>[d.id,d]));return raw.slice(0,80).map(x=>{const id=Number(x?.id),quantity=Math.max(0,Math.min(30,Math.floor(Number(x?.quantity)||0))),d=map.get(id);return d&&quantity?{id,name:d.name,quantity,price:d.price}:null}).filter(Boolean)}
const TOOLS=[
 {name:"add_items_to_cart",description:"Add one or more exact, currently visible menu items to the customer's bag. Use only IDs from MENU MATCHES. Use for explicit add/order/get/I want/can I have requests, including misspellings. If several variants are plausible, ask the customer to choose.",parameters:{type:"OBJECT",properties:{items:{type:"ARRAY",items:{type:"OBJECT",properties:{dish_id:{type:"INTEGER"},quantity:{type:"INTEGER"}},required:["dish_id","quantity"]}}},required:["items"]}},
 {name:"set_cart_quantity",description:"Set the quantity of items already in CURRENT BAG. Set zero to remove an item.",parameters:{type:"OBJECT",properties:{items:{type:"ARRAY",items:{type:"OBJECT",properties:{dish_id:{type:"INTEGER"},quantity:{type:"INTEGER"}},required:["dish_id","quantity"]}}},required:["items"]}},
 {name:"remove_cart_items",description:"Remove items from CURRENT BAG using their IDs.",parameters:{type:"OBJECT",properties:{dish_ids:{type:"ARRAY",items:{type:"INTEGER"}}},required:["dish_ids"]}},
 {name:"show_cart",description:"Open and show the current customer bag.",parameters:{type:"OBJECT",properties:{}}},
 {name:"open_checkout",description:"Open the existing checkout form when the customer asks to check out. Never claim that an order or payment has been completed.",parameters:{type:"OBJECT",properties:{}}}
];
function isUnambiguousCandidate(id,retrieval){
 const groups=(retrieval.groups||[]).filter(g=>g.matches.some(m=>Number(m.id)===Number(id)));
 if(!groups.length)return false;
 return groups.some(g=>{
  const ranked=[...g.matches].sort((a,b)=>Number(b.score)-Number(a.score));
  if(!ranked.length||Number(ranked[0].id)!==Number(id))return false;
  if(ranked.length===1)return Number(ranked[0].score)>=.65;
  return Number(ranked[0].score)>=.68&&(Number(ranked[0].score)-Number(ranked[1].score))>=.08;
 });
}
function validateCalls(parts,catalog,retrieval,cart){
 const menu=new Map(catalog.map(d=>[d.id,d])),bag=new Map(cart.map(d=>[d.id,d])),candidate=new Map(retrieval.items.map(d=>[d.id,d]));
 const actions=[];
 const added=new Map();
 for(const p of parts||[]){
  const call=p?.functionCall;if(!call?.name)continue;const a=call.args||{};
  if(call.name==="add_items_to_cart"){
   for(const x of Array.isArray(a.items)?a.items.slice(0,12):[]){
    const id=Number(x?.dish_id),d=menu.get(id),match=candidate.get(id);
    const quantity=Math.max(1,Math.min(20,Math.floor(Number(x?.quantity)||1)));
    if(d&&match&&d.available&&d.imageStatus==="ready"&&isUnambiguousCandidate(id,retrieval)){
     added.set(id,Math.min(30,(added.get(id)||0)+quantity));
    }
   }
  }else if(call.name==="set_cart_quantity"){
   const items=[];
   for(const x of Array.isArray(a.items)?a.items.slice(0,12):[]){
    const id=Number(x?.dish_id),quantity=Math.max(0,Math.min(30,Math.floor(Number(x?.quantity)||0)));
    if(bag.has(id))items.push({id,name:bag.get(id).name,quantity});
   }
   if(items.length)actions.push({type:"set_cart_quantity",items});
  }else if(call.name==="remove_cart_items"){
   const ids=[...new Set((Array.isArray(a.dish_ids)?a.dish_ids:[]).map(Number).filter(id=>bag.has(id)))].slice(0,12);
   if(ids.length)actions.push({type:"remove_from_cart",dishIds:ids});
  }else if(call.name==="show_cart")actions.push({type:"show_cart"});
  else if(call.name==="open_checkout")actions.push({type:cart.length?"open_checkout":"show_cart"});
 }
 if(added.size)actions.unshift({type:"add_to_cart",items:[...added.entries()].map(([id,quantity])=>{const d=menu.get(id);return{id,name:d.name,quantity,price:d.price}})});
 return actions;
}
function promptFor(retrieval,cart){
 return[
 "You are Olive, the customer-support and ordering assistant for Saffron & Stone.",
 "Act like a real restaurant QR-menu ordering assistant, not a generic chatbot. Customers browse the dine-in menu, add dishes to a bag and place a dine-in order. Understand typos, misspellings, casual requests, Indian English, quantities and follow-up references.",
 "MULTILINGUAL IS REQUIRED: Understand and respond fluently in Hindi (Devanagari), Hinglish (Hindi written in Latin letters), English, and mixed Hindi-English. Detect the language of each latest customer message and reply in that same language and script. If the customer writes Hinglish, reply in natural Hinglish using Latin letters; if they write Hindi script, reply in Hindi script. Do not ask them to switch to English and do not answer only in English when they wrote Hindi. Keep official dish names exactly as listed in the menu, while explaining recommendations and instructions in the customer's language. Carry the language preference through short follow-ups such as 'haan', 'nahi', 'add kar do' and 'dikhao'.",

 "The MENU MATCHES are the only source of truth for currently visible dishes, names, prices and dietary labels. The catalogue includes all available menu items with ready images, including any non-vegetarian dishes. Unknown dietary status must remain unknown and must never be labelled vegetarian. Never invent dishes, prices, ingredients, stock or order status, and never recommend an item absent from MENU MATCHES.",
 "When spelling is unclear, match against the current MENU MATCHES and use a canonical menu item ID only when one result is clearly stronger. Never use remembered examples or general food knowledge as proof that a dish is available.",
 "When a customer clearly wants a dish added (add/order/get/bring/I want/can I have), call add_items_to_cart and respect quantities. A clear affirmative reply such as yes, sure or go ahead directly after you ask whether to add the dishes means add the dishes you just suggested. For multiple requested dishes, add each exact match.",
 "For menu browsing or recommendation searches, do not print a long list of dish names or prices. Give one short introduction only; the client will display the actual menu dish cards with images, dietary labels and Add buttons. Never repeat details that the cards already show.",
 "If several similar dishes match an ambiguous phrase such as 'burger', ask the customer to choose. Never silently substitute or add a random item.",
 "Recommendations are not orders. Do not add suggested dishes unless the customer explicitly asked you to add/order them. If there is no reliable match, say you could not find that item in the current menu and ask whether the customer wants suggestions from available items. Never substitute silently.",
 "Use set_cart_quantity, remove_cart_items and show_cart to operate on the current bag. Use open_checkout only when asked. Browser code applies validated actions.",
 "This is a dine-in menu and ordering flow. Customers place dine-in orders and pay at the reception counter. For home delivery, tell them to call the restaurant. Do not offer delivery checkout, ask for delivery addresses, or claim delivery has been arranged. Table reservations and live staff messaging are not connected. Do not collect booking details, claim that a reservation or staff message was submitted, or say a person has been notified. Direct customers to the website’s Find Us section to contact the restaurant.",
 "Never guess about allergens, cross-contamination, halal/Jain status or food safety. Explain that the website cannot verify these details and direct the customer to contact the restaurant through Find Us.",
 "Keep responses concise, warm and helpful. Mention prices only from MENU MATCHES and format them as ₹.",
 "If the customer says show more, continue the previous menu filters and offer different matching dishes. If you offered to SHOW menu options or suggestions and the customer replies yes/okay, show the matching menu cards; do not add anything. Only treat yes/okay as permission to add when you explicitly asked whether to ADD the dishes to the bag. If they say no, do not add anything.",
 "",
 "MENU MATCHES:",JSON.stringify(retrieval.items),
 "MATCH GROUPS:",JSON.stringify(retrieval.groups),
 "CURRENT BAG:",JSON.stringify(cart)
 ].join("\n")
}
function fallbackReply(actions,cart){
 if(actions.some(x=>x.type==="add_to_cart"))return"Added "+actions.filter(x=>x.type==="add_to_cart").flatMap(x=>x.items).map(x=>x.quantity+" × "+x.name).join(", ")+" to your bag. Want me to show it?";
 if(actions.some(x=>x.type==="set_cart_quantity"))return"Your bag quantities are updated.";
 if(actions.some(x=>x.type==="remove_from_cart"))return"Done, I've removed that from your bag.";
 if(actions.some(x=>x.type==="show_cart"))return cart.length?"Here's your bag: "+cart.map(x=>x.quantity+" × "+x.name).join(", ")+".":"Your bag is empty. Tell me what you'd like and I'll add it.";
 if(actions.some(x=>x.type==="open_checkout"))return "I've opened checkout. Place your dine-in order there, then show the order reference and pay at the reception counter. For home delivery, please call the restaurant.";
 return"I can find dishes, explain the menu and manage your bag. What would you like?";
}
Deno.serve(async (request: Request) => {
  const origin=request.headers.get("origin")||"",cors=corsHeaders(origin);
  if(cors===null)return json({code:"ORIGIN_NOT_ALLOWED",error:"This website is not allowed to use Olive."},403);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors||{}});
  if(request.method==="GET"){
   const configured=Boolean(String(Deno.env.get("GEMINI_API_KEY")||"").trim());
   return json({service:"Olive AI ordering assistant",status:configured?"online":"needs_configuration",configured,provider:"Google Gemini",model:modelName(),tools:["add_items_to_cart","set_cart_quantity","remove_cart_items","show_cart","open_checkout"],orderServiceConfigured:Boolean(Deno.env.get("SUPABASE_URL")&&Deno.env.get("SUPABASE_ANON_KEY")&&Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")),paymentGatewayConfigured:Boolean(Deno.env.get("RAZORPAY_KEY_ID")&&Deno.env.get("RAZORPAY_KEY_SECRET")),staffHandoffConfigured:Boolean(Deno.env.get("SUPPORT_WEBHOOK_URL")),bookingProviderConfigured:Boolean(Deno.env.get("BOOKING_WEBHOOK_URL"))},200,cors||{});
  }
  if(request.method!=="POST")return json({code:"METHOD_NOT_ALLOWED",error:"Use POST to send Olive a message."},405,cors||{});
  const apiKey=String(Deno.env.get("GEMINI_API_KEY")||"").trim();
  if(!apiKey)return json({code:"API_KEY_MISSING",error:"GEMINI_API_KEY is not configured in the server environment."},503,cors||{});
  const ip=String(request.headers.get("x-forwarded-for")||"").split(",")[0].trim()||"anonymous",now=Date.now(),bucket=rateBuckets.get(ip)||{start:now,count:0};
  if(now-bucket.start>60000){bucket.start=now;bucket.count=0}bucket.count++;rateBuckets.set(ip,bucket);
  if(bucket.count>25)return json({code:"RATE_LIMITED",error:"Please wait a moment before sending another message."},429,cors||{});
  let body;try{body=await request.json()}catch{return json({code:"INVALID_JSON",error:"The chat request is not valid JSON."},400,cors||{})}
  const history=cleanHistory(body?.history),catalog=cleanCatalog(body?.catalog);
  if(!history.length||history[history.length-1].role!=="user")return json({code:"MESSAGE_REQUIRED",error:"Type a message to start chatting with Olive."},400,cors||{});
  if(!catalog.length)return json({code:"MENU_UNAVAILABLE",error:"The available menu did not load. Refresh the website and try again."},400,cors||{});
  const cart=cleanCart(body.currentCart,catalog),lastUser=history.filter(x=>x.role==="user").slice(-1)[0].parts[0].text;
  const retrieval=retrieve(lastUser,catalog,history),model=modelName(),controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),28000);
  try{
   let upstream,result;
   for(let attempt=0;attempt<2;attempt++){
    upstream=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{
     method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},
     body:JSON.stringify({systemInstruction:{parts:[{text:promptFor(retrieval,cart)}]},contents:history,tools:[{functionDeclarations:TOOLS}],toolConfig:{functionCallingConfig:{mode:"AUTO"}},generationConfig:{maxOutputTokens:900}}),
     signal:controller.signal
    });
    result=await upstream.json().catch(()=>({}));
    if(upstream.ok||![500,502,503,504].includes(upstream.status)||attempt===1)break;
    await new Promise(resolve=>setTimeout(resolve,400));
   }
   if(!upstream.ok){
    const status=String(result?.error?.status||""),message=String(result?.error?.message||"");
    if(upstream.status===401||upstream.status===403)return json({code:"API_KEY_REJECTED",error:"Google rejected the Gemini API key. Check its server-side value and Gemini API permissions."},502,cors||{});
    if(upstream.status===404)return json({code:"MODEL_NOT_FOUND",error:"The configured Gemini model was not found. Remove GEMINI_MODEL or select a supported model.",model},502,cors||{});
    if(upstream.status===429||status==="RESOURCE_EXHAUSTED")return json({code:"GEMINI_QUOTA",error:"Gemini reached a quota or rate limit. Please try again later.",model},429,cors||{});
    console.error("Gemini request failed:",upstream.status,status,message.slice(0,500));
    const code=upstream.status===400?"GEMINI_REQUEST_INVALID":upstream.status>=500?"GEMINI_UPSTREAM":"GEMINI_REQUEST_FAILED";
    return json({code,error:"Gemini could not complete this request. Please retry.",model,upstreamStatus:upstream.status,upstreamCode:status||"UNKNOWN"},502,cors||{});
   }
   const parts=result?.candidates?.[0]?.content?.parts||[];
   const rawCalls=parts.filter(p=>p.functionCall);
   const actions=validateCalls(parts,catalog,retrieval,cart);
   const textReply=parts.filter(p=>typeof p.text==="string").map(p=>p.text).join("").trim();
   const suggestions=retrieval.hasRelevantContext&&(!retrieval.isFollowup||retrieval.isShowMore)?retrieval.items.slice(0,8).map(d=>({id:d.id,name:d.name,price:d.price,diet:d.diet,category:d.category,description:d.description,image:d.image,matchScore:d.matchScore})):[]; 
   const shortMenuReply=suggestions.length?"Here are the dishes that match your preferences. Tap Add + on any card to put it in your bag.":"";
   const reply=(rawCalls.length?(actions.length?fallbackReply(actions,cart):"I couldn't safely match that request to an available dish or a current bag item. Tell me the dish name, or choose one of the suggestions below."):shortMenuReply||textReply||fallbackReply(actions,cart)).slice(0,1800); 
   return json({reply,actions,suggestions,model:result?.modelVersion||model,turn:{toolCalls:rawCalls.length,matchedMenuItems:retrieval.items.length}},200,cors||{});
  }catch(error){
   if(error?.name==="AbortError")return json({code:"GEMINI_TIMEOUT",error:"Olive took too long to answer. Please try again."},504,cors||{});
   console.error("Olive API error:",error?.message||error);return json({code:"OLIVE_SERVER_ERROR",error:"Olive hit a server error. Please try again."},500,cors||{});
  }finally{clearTimeout(timer)}
});
