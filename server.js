
const express=require("express");
const multer=require("multer");
const crypto=require("crypto");
const app=express();
const port=process.env.PORT||3000;
const orders=new Map();
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024}});

const ADMIN_USER=process.env.ADMIN_USER||"nebyu elias";
const ADMIN_PASS=process.env.ADMIN_PASSWORD||"123nebyu";
const ADMIN_TOKEN=crypto.createHash("sha256").update((process.env.SESSION_SECRET||"change-me")+ADMIN_USER).digest("hex");

app.use(express.urlencoded({extended:true}));
app.use(express.json());

function page(body,title="Kuta Events"){return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;background:#eee;color:#111}.hero{background:#080808;color:white;text-align:center;padding:38px 18px}.hero small,.gold{color:#f2b72f;letter-spacing:2px}.hero h1{margin:10px 0;font-size:clamp(34px,8vw,58px)}.hero span{color:#f2b72f}.wrap{max-width:850px;margin:24px auto;padding:0 16px}.card{background:#fff;border-radius:18px;padding:24px;box-shadow:0 8px 30px #0001;margin-bottom:20px}.row{display:flex;justify-content:space-between;gap:12px;margin:12px 0}label{display:block;font-weight:bold;margin-top:10px}input{width:100%;padding:13px;margin:7px 0 14px;border:1px solid #ccc;border-radius:9px;font-size:16px}.btn{width:100%;padding:15px;border:0;border-radius:10px;background:#111;color:#fff;font-size:16px;font-weight:bold}.pay{background:#090909;color:#fff;border-radius:12px;padding:16px;margin:16px 0}.wait{background:#090909;color:#fff;border:3px solid #e7aa20;border-radius:18px;padding:25px;text-align:center}.order{font-size:25px;font-weight:900;color:#f2b72f}.ticket{background:#090909;color:#fff;border:4px solid #e7aa20;border-radius:18px;padding:25px;text-align:center}.qr{background:white;padding:8px;width:190px;max-width:80%}.bad{color:#b00020}.ok{color:#07852b}.small{font-size:13px;color:#777}.adminbar{background:#090909;color:#fff;padding:18px;border-radius:14px;margin-bottom:18px}.request{background:#fff;border-radius:14px;padding:18px;margin:14px 0;border:1px solid #ddd}.shot{max-width:100%;max-height:360px;display:block;margin:12px 0;border-radius:8px}.approve,.reject{padding:11px 16px;border:0;border-radius:9px;font-weight:bold;margin-right:8px}.approve{background:#e7aa20}.reject{background:#ddd}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:9px;border-bottom:1px solid #ddd}
</style></head><body>${body}</body></html>`}

const customer=()=>page(`<section class="hero"><small>KUTA EVENTS PRESENTS</small><h1>እሸንዳ <span>PARTY VOL.2</span></h1></section><main class="wrap">
<form class="card" method="post" action="/api/orders" enctype="multipart/form-data"><h2>Buy Ticket</h2>
<div class="row"><span>Price</span><b>300 ETB / ticket</b></div><div class="row"><span>Location</span><b>AYAT TESFU MALL</b></div><div class="row"><span>Date</span><b>17/11/2018</b></div><div class="row"><span>Time</span><b>11:00 PM</b></div>
<label>Full name</label><input name="name" required><label>Phone number</label><input name="phone" required><label>Number of tickets</label><input name="qty" type="number" min="1" max="10" value="1" required>
<div class="row"><span>Total</span><b>300 ETB × quantity</b></div><div class="pay"><b>Payment</b><p>Telebirr: <b>0978167982</b><br>Nebyu Elias</p><p>CBE: <b>100042601007</b><br>Tobista Elias</p></div>
<label>Payment screenshot — required</label><input name="screenshot" type="file" accept="image/jpeg,image/png,image/webp" required><button class="btn">SUBMIT PAYMENT</button>
<p class="small">No reference number is required. Your ticket is issued after payment approval.</p></form></main>`);

app.get("/",(req,res)=>res.redirect("/customer"));
app.get("/customer",(req,res)=>res.send(customer()));

app.post("/api/orders",upload.single("screenshot"),(req,res)=>{
 const name=(req.body.name||"").trim(),phone=(req.body.phone||"").trim(),qty=Number(req.body.qty);
 if(!name||!phone||!Number.isInteger(qty)||qty<1||qty>10||!req.file)return res.status(400).send("Missing required information or screenshot.");
 const id="KUTA-"+crypto.randomBytes(4).toString("hex").toUpperCase();
 orders.set(id,{id,name,phone,qty,amount:qty*300,status:"PENDING",screenshot:req.file.buffer.toString("base64"),mime:req.file.mimetype,created:new Date().toISOString(),ticket:null});
 res.redirect("/waiting/"+id);
});

app.get("/waiting/:id",(req,res)=>{
 const o=orders.get(req.params.id); if(!o)return res.status(404).send("Order not found.");
 if(o.status==="APPROVED")return res.redirect("/ticket/"+o.id);
 if(o.status==="REJECTED")return res.send(page(`<main class="wrap"><div class="wait"><h2 class="bad">PAYMENT REJECTED</h2><p>Order ID</p><div class="order">${o.id}</div><p>Please contact the organizer.</p></div></main>`));
 res.send(page(`<main class="wrap"><div class="wait"><div class="gold"><b>KUTA EVENTS</b></div><h2>WAITING FOR PAYMENT APPROVAL</h2><p>Order ID</p><div class="order">${o.id}</div><p>We are checking your payment screenshot.</p><p>Status: <b>WAITING FOR APPROVAL</b></p><p class="small" style="color:#bbb">Keep this page open. It will update automatically after approval.</p></div></main><script>setInterval(()=>fetch("/api/orders/${o.id}").then(r=>r.json()).then(x=>{if(x.status==="APPROVED"||x.status==="REJECTED")location.reload()}),3000)</script>`));
});

app.get("/api/orders/:id",(req,res)=>{const o=orders.get(req.params.id);if(!o)return res.status(404).json({error:"Not found"});res.json({id:o.id,status:o.status})});

function auth(req,res,next){if(req.headers["x-admin-token"]===ADMIN_TOKEN)return next();if(req.query.token===ADMIN_TOKEN)return next();res.status(401).send("Unauthorized");}

app.get("/admin",(req,res)=>{if(req.query.token===ADMIN_TOKEN)return res.send(adminPage(ADMIN_TOKEN));res.send(page(`<main class="wrap"><form class="card" method="post" action="/admin/login"><h2>KUTA EVENTS ADMIN</h2><label>Username</label><input name="username" required><label>Password</label><input name="password" type="password" required><button class="btn">LOGIN</button></form></main>`,"Kuta Events Admin"))});
app.post("/admin/login",(req,res)=>{if(req.body.username===ADMIN_USER&&req.body.password===ADMIN_PASS)return res.redirect("/admin?token="+encodeURIComponent(ADMIN_TOKEN));res.status(401).send("Incorrect username or password.");});

function adminPage(token){let pending=[...orders.values()].filter(o=>o.status==="PENDING"),approved=[...orders.values()].filter(o=>o.status==="APPROVED");return page(`<main class="wrap"><div class="adminbar"><div class="gold">KUTA EVENTS</div><h1>Admin Dashboard</h1><p>Pending: ${pending.length} &nbsp; Approved: ${approved.length}</p></div>
<div class="card"><h2>Pending Payments</h2>${pending.length?pending.map(o=>`<div class="request"><b>${esc(o.name)}</b><br>${esc(o.phone)}<br>${o.qty} ticket(s) — ${o.amount} ETB<img class="shot" src="data:${o.mime};base64,${o.screenshot}"><form style="display:inline" method="post" action="/admin/approve/${o.id}?token=${encodeURIComponent(token)}"><button class="approve">APPROVE</button></form><form style="display:inline" method="post" action="/admin/reject/${o.id}?token=${encodeURIComponent(token)}"><button class="reject">REJECT</button></form></div>`).join(""):"No pending payments."}</div>
<div class="card"><h2>Approved Buyers</h2><table><tr><th>Name</th><th>Phone</th><th>Tickets</th><th>Ticket</th></tr>${approved.map(o=>`<tr><td>${esc(o.name)}</td><td>${esc(o.phone)}</td><td>${o.qty}</td><td>${o.ticket}</td></tr>`).join("")}</table></div></main>`)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
app.post("/admin/approve/:id",auth,(req,res)=>{let o=orders.get(req.params.id);if(o){o.status="APPROVED";o.ticket="KUTA-"+crypto.randomInt(100000,999999)}res.redirect("/admin?token="+encodeURIComponent(req.query.token))});
app.post("/admin/reject/:id",auth,(req,res)=>{let o=orders.get(req.params.id);if(o)o.status="REJECTED";res.redirect("/admin?token="+encodeURIComponent(req.query.token))});

app.get("/ticket/:id",(req,res)=>{let o=orders.get(req.params.id);if(!o||o.status!=="APPROVED")return res.status(403).send("Ticket not approved.");res.send(page(`<main class="wrap"><div class="ticket"><div class="gold">PAYMENT APPROVED ✓</div><h1>እሸንዳ PARTY VOL.2</h1><div class="order">${o.ticket}</div><h2>${esc(o.name)}</h2><p>${o.qty} ticket(s) • ${o.amount} ETB</p><p>AYAT TESFU MALL • 17/11/2018 • 11:00 PM</p><p>Order: ${o.id}</p></div></main>`,"Kuta Events Ticket"))});

app.listen(port,()=>console.log("Kuta Events running on "+port));
