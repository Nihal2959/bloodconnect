import { useState, useEffect, useRef } from "react";

/* ═══════════════════════════════════════════════════════════════════
   DATABASE READINESS LAYER
   ───────────────────────────────────────────────────────────────────
   To connect a real backend, replace each function below with an
   actual fetch() call to your API. The rest of the app stays the same.

   RECOMMENDED STACK:
   • Backend:  Node.js + Express  OR  Supabase (zero-backend option)
   • Database: PostgreSQL (via Supabase) or MongoDB Atlas
   • Auth:     Supabase Auth / Firebase Auth / JWT
   • Storage:  Supabase Storage / Cloudinary  (for profile photos)
   • Hosting:  Vercel (frontend) + Railway/Render (backend)

   TABLES NEEDED (SQL):
   ┌─ users          (id, name, blood_type, phone, city, age, gender, weight, pfp_url, donations, joined_at)
   ├─ donors         (id, user_id, is_available, last_donated_at, city, blood_type)
   ├─ sos_requests   (id, patient, blood_type, hospital, units, urgency, status, posted_at, posted_by)
   ├─ camps          (id, name, date, location, total_slots, booked_slots, time)
   ├─ camp_bookings  (id, camp_id, user_id, name, blood_type, slot, ticket_id, booked_at)
   ├─ donations      (id, user_id, date, camp_id, notes)
   ├─ hospitals      (id, name, address, phone, distance_km, city)
   └─ consults       (id, user_id, type, name, phone, date, note, status)

   ADMIN PANEL NEEDS:
   ├─ /admin/dashboard    — total users, donations, sos open count, camp fill rates
   ├─ /admin/users        — list, search, ban, edit blood type
   ├─ /admin/sos          — mark resolved, assign donors
   ├─ /admin/camps        — add/edit/cancel camps, see bookings
   ├─ /admin/donors       — verify donors, toggle availability
   └─ /admin/consults     — view and respond to consult requests
   ═══════════════════════════════════════════════════════════════════ */

var API_BASE = "http://103.127.164.28:36549";

var DB = {
  // ── Profile ──
  getProfile:   function(userId){ return Promise.resolve(null); /* GET /users/:id */ },
  saveProfile:  function(data){   return Promise.resolve(data); /* POST /users */ },
  updateProfile:function(id,data){return Promise.resolve(data); /* PATCH /users/:id */ },

  // ── Donors ──
  getDonors:    function(filters){ return Promise.resolve([]); /* GET /donors?blood=O+ */ },
  registerDonor:function(data){   return Promise.resolve(data); /* POST /donors */ },

  // ── SOS ──
  getSOS:       function(){ return Promise.resolve([]); /* GET /sos */ },
  postSOS:      function(data){ return Promise.resolve(data); /* POST /sos */ },
  respondSOS:   function(id,userId){ return Promise.resolve(); /* PATCH /sos/:id/respond */ },

  // ── Camps ──
  getCamps:     function(){ return Promise.resolve([]); /* GET /camps */ },
  bookCamp:     function(campId,data){ return Promise.resolve(data); /* POST /camps/:id/book */ },

  // ── Donations (history) ──
  getDonations: function(userId){ return Promise.resolve([]); /* GET /donations?user_id= */ },
  logDonation:  function(data){ return Promise.resolve(data); /* POST /donations */ },

  // ── Hospitals ──
  getHospitals: function(city){ return Promise.resolve([]); /* GET /hospitals?city= */ },

  // ── Consults ──
  bookConsult:  function(data){ return Promise.resolve(data); /* POST /consults */ },
  getConsults:  function(userId){ return Promise.resolve([]); /* GET /consults?user_id= */ },

  // ── Admin ──
  adminStats:   function(){ return Promise.resolve({}); /* GET /admin/stats */ },
  adminUsers:   function(page){ return Promise.resolve([]); /* GET /admin/users?page= */ },
  adminSOS:     function(){ return Promise.resolve([]); /* GET /admin/sos */ },
};


/* ── SVG primitives ── */
const Ic = ({ d, s=20, c="currentColor", w=1.7, f="none" }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={f} style={{display:"block",flexShrink:0}}>
    <path stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" d={d}/>
  </svg>
);
const BloodDrop = ({ s=20, c="#e22006" }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={c} style={{display:"block",flexShrink:0}}>
    <path d="M12 2 C12 2 4 11 4 16 a8 8 0 0 0 16 0 C20 11 12 2 12 2 z"/>
    <ellipse cx="9.5" cy="14" rx="1.4" ry="2.2" fill="rgba(255,255,255,0.28)"/>
  </svg>
);

/* ── Icons ── */
const I = {
  home:"M1 22V9.76a2 2 0 0 1 .851-1.636l9.575-6.72a1 1 0 0 1 1.149 0l9.574 6.72A2 2 0 0 1 23 9.76V22a1 1 0 0 1-1 1h-5.333a1 1 0 0 1-1-1v-5.674a1 1 0 0 0-1-1H9.333a1 1 0 0 0-1 1V22a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z",
  donors:"M8 24v-5m8 5v-5M3 24v-5c0-4.97 4.03-8 9-8s9 3.03 9 8v5m-9-13a5 5 0 1 0 0-10a5 5 0 0 0 0 10Z",
  reg:"M16 3h5v20H3V3h5m0-2h8v5H8z",
  camps:"M3 21h18M9 21V10.5M15 21V10.5M3 10.5l9-7.5 9 7.5",
  sos:"M12 9v4m0 4h.01M4.93 4.93C2.29 7.56 2 12 2 12s4.44-.29 7.07-2.93A5 5 0 0 0 4.93 4.93zM19.07 4.93C21.71 7.56 22 12 22 12s-4.44-.29-7.07-2.93a5 5 0 0 1 4.14-4.14zM12 22s0-4.44-2.93-7.07A5 5 0 0 0 4.93 19.07M12 22s0-4.44 2.93-7.07a5 5 0 0 1 4.14 4.14",
  finder:"M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2v-4M9 21H5a2 2 0 0 1-2-2v-4m0 0h18",
  profile:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  faq:"M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  doctor:"M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  close:"M18 6L6 18M6 6l12 12",
  heart:"M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
  map:"M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  cal:"M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18",
  clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  check:"M20 6L9 17l-5-5",
  arrow:"M5 12h14M12 5l7 7-7 7",
  phone:"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z",
  badge:"M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8.21 13.89 7 23l5-3 5 3-1.21-9.12",
  stats:"M18 20V10M12 20V4M6 20v-6",
  ticket:"M15 5v2M15 11v2M15 17v2M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2z",
  plus:"M12 5v14M5 12h14",
  edit:"M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7m-1.414-9.414a2 2 0 1 1 2.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  shield:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  star:"M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  info:"M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z",
  syringe:"m18 2 4 4-14 14H4v-4L18 2zm-3 3 4 4",
  logout:"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  hosp:"M3 21h18M9 21V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v16M9 10.5h6M12 8v5",
  chevron:"M6 9l6 6 6-6",
  camera:"M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  moon:"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z",
  sun:"M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42M12 5a7 7 0 1 0 0 14A7 7 0 0 0 12 5z",
  bell:"M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0",
  send:"M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  bot:"M12 2a4 4 0 0 1 4 4v1h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1V6a4 4 0 0 1 4-4zM9 9v1m6-1v1M9 14h6",
  trash:"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
  share:"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13",
  drop:"M12 2 C12 2 5 10 5 15 a7 7 0 0 0 14 0 C19 10 12 2 12 2 z",
  history:"M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  hospital2:"M8 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4m-4-8v6m-3-3h6",
  sparkle:"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
};

/* ── Data ── */
const BTS = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const COMPAT = {
  "A+": {give:["A+","AB+"],            take:["A+","A-","O+","O-"]},
  "A-": {give:["A+","A-","AB+","AB-"], take:["A-","O-"]},
  "B+": {give:["B+","AB+"],            take:["B+","B-","O+","O-"]},
  "B-": {give:["B+","B-","AB+","AB-"], take:["B-","O-"]},
  "AB+":{give:["AB+"],                 take:BTS},
  "AB-":{give:["AB+","AB-"],           take:["A-","B-","AB-","O-"]},
  "O+": {give:["A+","B+","O+","AB+"],  take:["O+","O-"]},
  "O-": {give:BTS,                     take:["O-"]},
};
const RARITIES = {
  "O+":"Most Common (38%)","A+":"Very Common (34%)","B+":"Common (9%)",
  "AB+":"Uncommon (3%)","O-":"Rare (7%)","A-":"Rare (6%)","B-":"Very Rare (2%)","AB-":"Rarest (1%)"
};

// Camp dates as real Date objects for countdown (relative to Mar 11, 2026)
const CAMP_DATE_MAP = {1:new Date(2026,2,15),2:new Date(2026,2,22),3:new Date(2026,3,1),4:new Date(2026,3,10)};
const CAMPS = [
  {id:1,name:"City Blood Drive",  date:"Mar 15",location:"Pimpri Community Hall",    slots:40, booked:27,time:"9 AM–4 PM"},
  {id:2,name:"Life Saver Camp",   date:"Mar 22",location:"Chinchwad Sports Complex", slots:60, booked:18,time:"8 AM–6 PM"},
  {id:3,name:"Red Cross Drive",   date:"Apr 1", location:"Pune Civil Hospital",      slots:80, booked:55,time:"10 AM–5 PM"},
  {id:4,name:"University Camp",   date:"Apr 10",location:"PICT Campus, Pune",        slots:100,booked:32,time:"9 AM–3 PM"},
];
const INIT_DONORS = [];
const INIT_SOS = [];
const HOSPITALS = [
  {name:"KEM Hospital Blood Bank",      addr:"Rasta Peth, Pune 411011",          phone:"020-26128000",dist:"4.2 km"},
  {name:"Sassoon General Hospital",     addr:"Pune Station Road, Pune 411001",   phone:"020-26128000",dist:"5.8 km"},
  {name:"Pimpri Chinchwad Blood Bank",  addr:"PCMC Bhavan, Pimpri 411018",       phone:"020-27425555",dist:"1.1 km"},
  {name:"Aditya Birla Memorial Hosp.",  addr:"Chinchwad, Pune 411033",           phone:"020-30584444",dist:"2.3 km"},
  {name:"Ruby Hall Clinic",             addr:"Sassoon Road, Pune 411001",        phone:"020-26163391",dist:"6.0 km"},
  {name:"Jehangir Hospital Blood Bank", addr:"Sassoon Road, Pune 411001",        phone:"020-66813333",dist:"5.9 km"},
];
const FAQS = [
  {q:"Will I feel dizzy or weak after donating?",a:"Most people feel completely fine! Dizziness affects less than 1% of donors. Eating a good meal beforehand and staying hydrated almost completely eliminates this risk.",myth:true,label:"MYTH BUSTED"},
  {q:"Does donating blood hurt?",a:"You'll feel a small pinch from the needle — similar to a routine blood test. The 8–10 minute donation itself is painless.",myth:true,label:"MYTH BUSTED"},
  {q:"Will I lose too much blood?",a:"You donate about 450ml — less than 10% of your total blood volume. Your body compensates rapidly. Plasma is replaced within 24 hours.",myth:true,label:"MYTH BUSTED"},
  {q:"Can I get infected from donating?",a:"Absolutely not. Every needle and equipment used is brand new, sterile, and single-use.",myth:true,label:"MYTH BUSTED"},
  {q:"How often can I donate?",a:"Whole blood: every 56 days (8 weeks). Platelets: every 7 days, up to 24 times/year. Plasma: every 28 days.",myth:false,label:"GOOD TO KNOW"},
  {q:"Who cannot donate blood?",a:"You should wait if you have had a fever in the last 2 weeks, are pregnant or breastfeeding, had a tattoo in the last 6 months, or are on certain medications.",myth:false,label:"ELIGIBILITY"},
  {q:"What should I do before donating?",a:"Eat a healthy iron-rich meal 2–3 hours before. Drink 2–3 extra glasses of water. Avoid alcohol for 24 hours prior.",myth:false,label:"PREPARATION"},
  {q:"What happens to my blood after donation?",a:"Your blood is tested, separated into components, and matched to patients. One donation can save up to 3 lives.",myth:false,label:"WHAT HAPPENS"},
];
const CONSULT_TYPES = [
  {id:"pre-donation",label:"Pre-Donation Check",  desc:"Talk to a doctor before your first donation",  icon:I.syringe,color:"#3b82f6"},
  {id:"post-care",   label:"Post-Donation Care",   desc:"Feel something unusual after donating?",        icon:I.heart,  color:"#e22006"},
  {id:"eligibility", label:"Eligibility Query",    desc:"Unsure if you can donate? Ask a doctor",       icon:I.shield, color:"#8b5cf6"},
  {id:"general",     label:"General Health Q&A",   desc:"Ask any blood or donation-related question",   icon:I.faq,    color:"#059669"},
  {id:"mental",      label:"Anxiety / Needle Fear",desc:"Get support for donation anxiety",             icon:I.star,   color:"#f59e0b"},
  {id:"diet",        label:"Diet & Nutrition",     desc:"What to eat before and after donating",        icon:I.info,   color:"#06b6d4"},
];
const UPDATES = [
  {tag:"PRIVACY FIX", msg:"Donor phone numbers are now hidden. Use Request Contact to reach a donor privately.",  col:"#7c3aed",ic:"shield"},
  {tag:"BUG FIX",     msg:"Profile page had a bug where Create Profile and Save showed together. Now fixed!",     col:"#059669",ic:"check"},
  {tag:"NEW",         msg:"Donation History page - log your donations and track your next eligible date.",         col:"#3b82f6",ic:"history"},
  {tag:"NEW",         msg:"Nearby Hospitals lists 6 blood banks in Pune and Pimpri with tap-to-call numbers.",    col:"#f97316",ic:"hosp"},
  {tag:"NEW",         msg:"SOS and Donors pages show a You Match banner if your blood type can help.",             col:"#e22006",ic:"heart"},
  {tag:"NEW",         msg:"Camp countdown timers and WhatsApp share button on every camp card.",                   col:"#d97706",ic:"camps"},
  {tag:"IMPROVEMENT", msg:"Dark mode no longer has flashing or glowing animations - cleaner look.",               col:"#6b7280",ic:"moon"},
];
const DEFAULT_PROFILE = {name:"",blood:"O+",phone:"",city:"",age:"",gender:"",donations:0,joined:"Mar 2026",weight:"",pfp:null};
const HEALTH_TIPS = [
  {tip:"Eat iron-rich foods like spinach, lentils, and red meat 24hrs before donating.",icon:"🥬",col:"#059669"},
  {tip:"Drink at least 500ml of extra water before your donation appointment.",icon:"💧",col:"#0369a1"},
  {tip:"Avoid fatty foods like fries or chips before donating — they affect blood tests.",icon:"🥗",col:"#d97706"},
  {tip:"Get 7–8 hours of sleep the night before for a smooth donation experience.",icon:"😴",col:"#7c3aed"},
  {tip:"Wear a short-sleeved or loose shirt so the nurse can access your arm easily.",icon:"👕",col:"#e22006"},
  {tip:"After donation, rest for 10–15 mins and have a light snack before leaving.",icon:"🍪",col:"#f59e0b"},
];
const BADGES = [
  {tier:"Bronze",  min:1,  max:2,  color:"#cd7f32",bg:"#fdf5ec",icon:"🥉"},
  {tier:"Silver",  min:3,  max:4,  color:"#9ca3af",bg:"#f3f4f6",icon:"🥈"},
  {tier:"Gold",    min:5,  max:9,  color:"#d97706",bg:"#fffbeb",icon:"🥇"},
  {tier:"Platinum",min:10, max:999,color:"#7c3aed",bg:"#f5f3ff",icon:"💎"},
];

function getBadge(count) {
  for(var i=0;i<BADGES.length;i++){
    if(count>=BADGES[i].min && count<=BADGES[i].max) return BADGES[i];
  }
  return null;
}
function getNextEligible(dateStr) {
  var d = new Date(dateStr);
  if(isNaN(d)) return null;
  var next = new Date(d.getTime() + 56*24*60*60*1000);
  return next;
}
function daysUntil(date) {
  var now = new Date(2026,2,11); // App reference date
  var diff = Math.ceil((date - now)/(24*60*60*1000));
  return diff;
}
function campCountdown(campId) {
  var d = CAMP_DATE_MAP[campId];
  if(!d) return "";
  var days = daysUntil(d);
  if(days < 0) return "Passed";
  if(days === 0) return "Today!";
  if(days === 1) return "Tomorrow!";
  return "In "+days+" days";
}

/* ── Global CSS ── */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800;900&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:'Geist',sans-serif;-webkit-tap-highlight-color:transparent;overscroll-behavior:none}
input,select,button,textarea{font-family:'Geist',sans-serif}
input::placeholder,textarea::placeholder{color:#bbb3cc}
::-webkit-scrollbar{width:3px}
::-webkit-scrollbar-thumb{background:#e22006;border-radius:99px}
@keyframes fadeUp    {0%{opacity:0;transform:translateY(16px)}100%{opacity:1;transform:translateY(0)}}
@keyframes scaleIn   {0%{opacity:0;transform:scale(0.94)}100%{opacity:1;transform:scale(1)}}
@keyframes slideRight{0%{opacity:0;transform:translateX(-100%)}100%{opacity:1;transform:translateX(0)}}
@keyframes overlayIn {0%{opacity:0}100%{opacity:1}}
@keyframes heartbeat {0%,100%{transform:scale(1)}14%{transform:scale(1.22)}28%{transform:scale(1)}42%{transform:scale(1.12)}}
@keyframes barGrow   {0%{width:0}100%{width:var(--w)}}
@keyframes toastIn   {0%{opacity:0;transform:translateX(-50%) translateY(-14px)}100%{opacity:1;transform:translateX(-50%) translateY(0)}}
@keyframes float     {0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes slideDown {0%{opacity:0;transform:translateY(-8px)}100%{opacity:1;transform:translateY(0)}}

@keyframes spin      {0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
.page{animation:fadeUp 0.34s cubic-bezier(.22,.68,0,1.18) both}
.card{transition:transform 0.18s ease,box-shadow 0.18s ease}
.card:hover{transform:translateY(-2px)}
.btn{cursor:pointer;transition:transform 0.13s,opacity 0.13s;position:relative;overflow:hidden}
.btn:active{transform:scale(0.96);opacity:0.88}
.tab{cursor:pointer;transition:all 0.18s;border:none;background:transparent}
.tab:active{opacity:0.7}
input:focus,select:focus,textarea:focus{border-color:rgba(226,32,6,0.4)!important;outline:none}
.sg{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.dg{display:grid;grid-template-columns:1fr;gap:12px}
.cg{display:grid;grid-template-columns:1fr;gap:12px}
.stk{display:grid;grid-template-columns:repeat(2,1fr);gap:9px}
@media(min-width:520px){.sg{grid-template-columns:repeat(4,1fr)!important}}
@media(min-width:540px){.stk{grid-template-columns:repeat(4,1fr)!important}}
@media(min-width:600px){.dg{grid-template-columns:repeat(2,1fr)!important}}
@media(min-width:900px){.dg{grid-template-columns:repeat(3,1fr)!important}}
@media(min-width:600px){.cg{grid-template-columns:repeat(2,1fr)!important}}
.ai-msg-user{animation:fadeUp 0.2s ease both}
.ai-msg-bot{animation:fadeUp 0.2s ease both}
`;

const red = "#e22006";
const BORDER = "rgba(220,210,240,0.7)";

/* ── Atom components ── */
const Avatar = function(p) {
  var name=p.name,size=p.size||44,color=p.color,pfp=p.pfp||null;
  var cols=["#e22006","#7c3aed","#0369a1","#065f46","#c2410c","#7e22ce"];
  var bg=color||cols[name.charCodeAt(0)%cols.length];
  if(pfp) return <img src={pfp} alt={name} style={{width:size,height:size,borderRadius:"50%",objectFit:"cover",flexShrink:0,boxShadow:"0 4px 14px rgba(0,0,0,0.2)"}}/>;
  return <div style={{width:size,height:size,borderRadius:"50%",background:"linear-gradient(135deg,"+bg+","+bg+"aa)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:700,fontSize:size*0.36,flexShrink:0,fontFamily:"'Geist',sans-serif"}}>{name[0].toUpperCase()}</div>;
};
const BloodBadge = function(p) {
  var lg=p.lg||false;
  return <span style={{background:"linear-gradient(135deg,"+red+",#ff4500)",borderRadius:8,padding:lg?"7px 14px":"4px 10px",fontSize:lg?16:12,fontWeight:700,color:"#fff",display:"inline-block",letterSpacing:0.5,fontFamily:"'Geist Mono',monospace",boxShadow:"none"}}>{p.type}</span>;
};
const Pill = function(p) {
  var isCrit=p.urgency==="critical";
  return <span style={{fontSize:10,fontWeight:600,letterSpacing:1,color:isCrit?red:"#d97706",background:isCrit?"rgba(226,32,6,0.08)":"rgba(217,119,6,0.08)",borderRadius:99,padding:"3px 8px",display:"inline-flex",alignItems:"center",gap:4}}><span style={{width:5,height:5,borderRadius:"50%",background:isCrit?red:"#d97706",display:"inline-block"}}/>{p.urgency.toUpperCase()}</span>;
};
const Bar = function(p) {
  var c=p.pct>70?"#16a34a":p.pct>40?"#d97706":red;
  return <div style={{height:5,background:"rgba(150,130,200,0.15)",borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",background:"linear-gradient(90deg,"+c+","+c+"aa)",borderRadius:99,width:p.pct+"%","--w":p.pct+"%",animation:"barGrow 1s "+(p.delay||0)+"s ease both"}}/></div>;
};
const Label = function(p) { return <div style={{fontSize:10,letterSpacing:1.8,color:p.tc||"#9580bb",marginBottom:6,fontWeight:600}}>{p.children}</div>; };
const Input = function(p) {
  var style=p.style||{},bc=p.bc||BORDER,bg=p.bg||"#fdfcff",tc=p.tc||"#0f0f14",rest={};
  for(var k in p){if(k!=="style"&&k!=="bc"&&k!=="bg"&&k!=="tc") rest[k]=p[k];}
  return <input style={{width:"100%",padding:"11px 14px",border:"1.5px solid "+bc,borderRadius:12,fontSize:14,background:bg,color:tc,transition:"all 0.18s",fontFamily:"'Geist',sans-serif",fontWeight:400,...style}} {...rest}/>;
};
const Select = function(p) {
  var style=p.style||{},bc=p.bc||BORDER,bg=p.bg||"#fdfcff",tc=p.tc||"#0f0f14",rest={};
  for(var k in p){if(k!=="style"&&k!=="bc"&&k!=="bg"&&k!=="tc"&&k!=="children") rest[k]=p[k];}
  return <select style={{width:"100%",padding:"11px 14px",border:"1.5px solid "+bc,borderRadius:12,fontSize:14,background:bg,color:tc,cursor:"pointer",transition:"all 0.18s",fontFamily:"'Geist',sans-serif",...style}} {...rest}>{p.children}</select>;
};
const Btn = function(p) {
  var outline=p.outline||false,style=p.style||{};
  return <button className="btn" onClick={p.onClick} style={{width:"100%",padding:"13px 18px",background:outline?"transparent":"linear-gradient(135deg,"+red+",#ff4500)",border:outline?"1.5px solid "+red:"none",borderRadius:14,color:outline?red:"#fff",fontWeight:600,fontSize:14,cursor:"pointer",boxShadow:"none",display:"flex",alignItems:"center",justifyContent:"center",gap:8,fontFamily:"'Geist',sans-serif",...style}}>{p.children}</button>;
};
const Card = function(p) {
  var style=p.style||{},bg=p.bg||"#ffffff",bd=p.bd||BORDER;
  return <div className="card" style={{background:bg,borderRadius:20,padding:18,boxShadow:"none",marginBottom:12,border:"1px solid "+bd,...style}}>{p.children}</div>;
};
const SectionHead = function(p) {
  return <div style={{marginBottom:20}}><h1 style={{fontSize:26,fontWeight:800,color:p.tc||"#0f0f14",letterSpacing:-0.8,lineHeight:1.2}}>{p.title}</h1>{p.sub&&<p style={{fontSize:13,color:p.sc||"#9ca3af",marginTop:5,fontWeight:400}}>{p.sub}</p>}</div>;
};

/* ── Ticket Modal ── */
function TicketModal(p) {
  var t=p.ticket;
  return (
    <div onClick={p.onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.65)",zIndex:1200,display:"flex",alignItems:"center",justifyContent:"center",padding:18,animation:"overlayIn 0.2s ease"}}>
      <div onClick={function(e){e.stopPropagation();}} style={{background:"#fff",borderRadius:24,overflow:"hidden",width:"100%",maxWidth:390,boxShadow:"0 32px 80px rgba(0,0,0,0.3)",animation:"scaleIn 0.28s cubic-bezier(.22,.68,0,1.2)"}}>
        <div style={{background:"linear-gradient(135deg,"+red+",#ff4500)",padding:"24px 22px 18px"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div style={{animation:"heartbeat 2s ease infinite"}}><BloodDrop s={28} c="#fff"/></div>
              <div><div style={{fontSize:20,fontWeight:800,color:"#fff",letterSpacing:-0.5}}>BloodConnect</div><div style={{fontSize:9,color:"rgba(255,255,255,0.6)",letterSpacing:2.5,fontWeight:500}}>DONATION TICKET</div></div>
            </div>
            <div style={{background:"rgba(255,255,255,0.2)",borderRadius:10,padding:"5px 12px",fontFamily:"'Geist Mono',monospace",fontSize:18,fontWeight:600,color:"#fff"}}>{t.blood}</div>
          </div>
        </div>
        <div style={{borderTop:"2px dashed rgba(226,32,6,0.18)",margin:"0 20px"}}/>
        <div style={{padding:"18px 22px"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
            {[["DONOR",t.name],["TICKET ID",t.id],["PHONE",t.phone],["CAMP",t.camp],["DATE",t.date],["SLOT",t.slot]].map(function(pair){
              return <div key={pair[0]}><div style={{fontSize:9,letterSpacing:2,color:"#9580bb",marginBottom:3,fontWeight:600}}>{pair[0]}</div><div style={{fontSize:13,fontWeight:600,color:"#0f0f14"}}>{pair[1]}</div></div>;
            })}
          </div>
          <div style={{display:"flex",gap:"2px",justifyContent:"center",margin:"12px 0",opacity:0.15}}>
            {Array.from({length:40}).map(function(_,i){return <div key={i} style={{width:i%3===0?3:1,height:36,background:"#0f0f14",borderRadius:1}}/>;}) }
          </div>
          <div style={{background:"#f0fdf4",border:"1.5px solid #86efac",borderRadius:14,padding:"12px",textAlign:"center"}}>
            <div style={{color:"#16a34a",fontWeight:700,fontSize:14,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
              <Ic d={I.check} s={15} c="#16a34a" w={2.5}/> CONFIRMED — You're a hero!
            </div>
          </div>
        </div>
        <div style={{display:"flex",gap:0}}>
          <button className="btn" onClick={function(){
            var text="BloodConnect Donation Ticket\nDonor: "+t.name+"\nTicket: "+t.id+"\nCamp: "+t.camp+"\nDate: "+t.date+"\nSlot: "+t.slot+"\nBlood: "+t.blood;
            if(navigator.share){
              navigator.share({title:"BloodConnect Ticket",text:text}).catch(function(){});
            } else if(navigator.clipboard){
              navigator.clipboard.writeText(text).then(function(){alert("Ticket details copied!");}).catch(function(){alert("Copy failed. Screenshot this ticket.");});
            } else {
              alert("Screenshot this ticket to save it!");
            }
          }} style={{flex:1,padding:"14px",background:"#f8f8f8",border:"none",borderBottomLeftRadius:24,color:"#333",fontWeight:600,fontSize:13,cursor:"pointer",fontFamily:"Geist,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Ic d={I.share} s={14} c="#333" w={2}/> Share
          </button>
          <div style={{width:1,background:"#e5e5e5"}}/>
          <button className="btn" onClick={p.onClose} style={{flex:1,padding:"14px",background:"#f8f8f8",border:"none",borderBottomRightRadius:24,color:red,fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"Geist,sans-serif"}}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Drawer ── */
function Drawer(p) {
  var items=[
    {id:"home",   icon:I.home,   label:"Home",       desc:"Dashboard"},
    {id:"donors", icon:I.donors, label:"Donors",     desc:"Browse donors"},
    {id:"reg",    icon:I.reg,    label:"Register",   desc:"Become a donor"},
    {id:"camps",  icon:I.camps,  label:"Camps",      desc:"Book a slot"},
    {id:"sos",    icon:I.sos,    label:"SOS",        desc:"Emergency"},
    {id:"finder", icon:I.finder, label:"Finder",     desc:"Blood types"},
    {id:"hospitals",icon:I.hospital2,label:"Hospitals",desc:"Nearby blood banks"},
    {id:"history",icon:I.history,label:"My History", desc:"Donation log"},
    {id:"consult",icon:I.doctor, label:"Consult",    desc:"See a doctor"},
    {id:"faq",    icon:I.faq,    label:"FAQ",        desc:"Common questions"},
    {id:"ai",     icon:I.sparkle,label:"Health Expert",desc:"Ask anything"},
    {id:"profile",icon:I.profile,label:"Profile",    desc:"Your account"},
  ];
  if(!p.open) return null;
  return (
    <React.Fragment>
      <div onClick={p.onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",zIndex:500,animation:"overlayIn 0.18s ease",backdropFilter:"blur(4px)"}}/>
      <div style={{position:"fixed",top:0,left:0,bottom:0,width:280,zIndex:600,background:p.dark?"#141414":"#fff",boxShadow:"10px 0 40px rgba(0,0,0,0.12)",animation:"slideRight 0.3s cubic-bezier(.22,.68,0,1.2)",borderTopRightRadius:24,borderBottomRightRadius:24,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        <div style={{background:"linear-gradient(135deg,"+red+",#ff4500)",padding:"28px 20px 20px"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
            <div style={{display:"flex",alignItems:"center",gap:9}}>
              <div style={{animation:"heartbeat 2.5s ease infinite"}}><BloodDrop s={26} c="#fff"/></div>
              <div style={{fontSize:20,fontWeight:800,color:"#fff",letterSpacing:-0.5}}>BloodConnect</div>
            </div>
            <button onClick={p.onClose} className="btn" style={{background:"rgba(255,255,255,0.2)",border:"none",borderRadius:50,width:32,height:32,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Ic d={I.close} s={14} c="#fff" w={2.5}/>
            </button>
          </div>
          <div style={{background:"rgba(255,255,255,0.14)",borderRadius:14,padding:"10px 14px"}}>
            <div style={{fontSize:10,color:"rgba(255,255,255,0.6)",marginBottom:2,fontWeight:500}}>{'Today\'s impact'}</div>
            <div style={{fontSize:20,fontWeight:800,color:"#fff",letterSpacing:-0.5}}>3 lives saved 🩸</div>
          </div>
        </div>
        <nav style={{flex:1,padding:"10px 8px",overflowY:"auto"}}>
          {items.map(function(item,i){
            var active=p.tab===item.id;
            return (
              <button key={item.id} onClick={function(){p.go(item.id);p.onClose();}} className="tab"
                style={{width:"100%",padding:"10px 12px",borderRadius:14,border:"none",background:active?red+"0d":"transparent",display:"flex",alignItems:"center",gap:12,cursor:"pointer",marginBottom:2,textAlign:"left",borderLeft:"3px solid "+(active?red:"transparent"),animation:"fadeUp 0.28s "+(i*0.03)+"s both"}}>
                <Ic d={item.icon} s={18} c={active?red:(p.dark?"#888888":"#9ca3af")} w={1.8}/>
                <div>
                  <div style={{fontWeight:active?700:500,fontSize:13,color:active?red:(p.dark?p.ttext:"#374151")}}>{item.label}</div>
                  <div style={{fontSize:10,color:p.dark?p.tsub:"#bbb",marginTop:1}}>{item.desc}</div>
                </div>
                {active&&<div style={{marginLeft:"auto",width:6,height:6,borderRadius:2,background:red}}/>}
              </button>
            );
          })}
        </nav>
        <div style={{padding:"12px 16px",borderTop:"1px solid "+p.tbdr}}>
          <div style={{fontSize:11,color:p.tsub,textAlign:"center",fontWeight:400}}>BloodConnect v5 · Powered by AI</div>
        </div>
      </div>
    </React.Fragment>
  );
}

function HamBtn(p) {
  return (
    <button onClick={p.onClick} className="btn" style={{width:40,height:40,borderRadius:12,border:"1.5px solid "+p.tbdr,background:p.tcard,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:5,padding:0,boxShadow:"0 2px 8px rgba(0,0,0,0.05)"}}>
      {[0,1,2].map(function(i){
        return <span key={i} style={{display:"block",height:2,borderRadius:99,background:p.open?red:"#374151",transition:"all 0.28s cubic-bezier(.22,.68,0,1.2)",width:p.open&&i===1?0:[18,13,18][i],transform:p.open&&i===0?"translateY(7px) rotate(45deg)":p.open&&i===2?"translateY(-7px) rotate(-45deg)":"none"}}/>;
      })}
    </button>
  );
}

const NAV = [
  {id:"home",   icon:I.home,   label:"Home"},
  {id:"donors", icon:I.donors, label:"Donors"},
  {id:"camps",  icon:I.camps,  label:"Camps"},
  {id:"sos",    icon:I.sos,    label:"SOS"},
  {id:"ai",     icon:I.sparkle,label:"Expert"},
  {id:"profile",icon:I.profile,label:"Me"},
];

function BottomNav(p) {
  return (
    <nav style={{position:"fixed",bottom:0,left:0,right:0,zIndex:400,background:p.tnav,backdropFilter:"blur(20px)",borderTop:"1px solid "+p.tbdr,display:"flex",boxShadow:p.dark?"none":"0 -4px 20px rgba(100,80,160,0.08)"}}>
      {NAV.map(function(t){
        var active=p.tab===t.id;
        return (
          <button key={t.id} className="tab" onClick={function(){p.go(t.id);}} style={{flex:1,padding:"10px 2px 12px",display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            <div style={{transition:"transform 0.2s",transform:active?"scale(1.18)":"scale(1)"}}><Ic d={t.icon} s={20} c={active?red:"#c4b5d4"} w={active?2.1:1.6}/></div>
            <span style={{fontSize:9,fontWeight:active?700:400,color:active?red:"#c4b5d4",transition:"color 0.18s",letterSpacing:0.3}}>{t.label}</span>
            {active&&<div style={{width:16,height:3,borderRadius:99,background:red}}/>}
          </button>
        );
      })}
    </nav>
  );
}

/* ══════════════════════════════════════════
   MAIN APP
══════════════════════════════════════════ */
export default function App() {
  // Auth state - persisted in localStorage
  var _auth=useState(function(){try{var s=localStorage.getItem("bc_phone");return s||null;}catch(e){return null;}}()),authPhone=_auth[0],setAuthPhone=_auth[1];
  var _loginScreen=useState(function(){try{return !localStorage.getItem("bc_phone");}catch(e){return true;}}()),showLogin=_loginScreen[0],setShowLogin=_loginScreen[1];
  var _loginPhone=useState(""),loginPhone=_loginPhone[0],setLoginPhone=_loginPhone[1];
  var _loginLoading=useState(false),loginLoading=_loginLoading[0],setLoginLoading=_loginLoading[1];
  var _tab=useState("home"),tab=_tab[0],setTab=_tab[1];
  var _drw=useState(false),drawer=_drw[0],setDrawer=_drw[1];
  var _don=useState(INIT_DONORS),donors=_don[0],setDonors=_don[1];
  var _sos=useState(INIT_SOS),sos=_sos[0],setSos=_sos[1];
  var _bkd=useState([]),booked=_bkd[0],setBooked=_bkd[1];
  var _cmp=useState([]),camps=_cmp[0],setCamps=_cmp[1];
  var _stats=useState({total_donors:0,lives_saved:0,total_camps:0,total_donations:0}),stats=_stats[0],setStats=_stats[1];
  var _tkt=useState(null),ticket=_tkt[0],setTicket=_tkt[1];
  var _sbt=useState(null),selBT=_sbt[0],setSelBT=_sbt[1];
  var _fbt=useState(""),filterBT=_fbt[0],setFBT=_fbt[1];
  var _tst=useState(null),toast=_tst[0],setToast=_tst[1];
  var _faq=useState(null),openFaq=_faq[0],setOpenFaq=_faq[1];
  var _prf=useState(DEFAULT_PROFILE),profile=_prf[0],setProfile=_prf[1];
  var _edt=useState(false),editMode=_edt[0],setEdit=_edt[1];
  var _crt=useState(false),creating=_crt[0],setCreating=_crt[1];
  var _epp=useState(DEFAULT_PROFILE),editP=_epp[0],setEditP=_epp[1];
  var _cof=useState({type:"pre-donation",name:"",phone:"",date:"",note:""}),consultF=_cof[0],setConsultF=_cof[1];
  var _cod=useState([]),consultDone=_cod[0],setConsultDone=_cod[1];
  var _dnf=useState({name:"",blood:"O+",phone:"",city:""}),donorF=_dnf[0],setDonorF=_dnf[1];
  var _cpf=useState({name:"",blood:"O+",phone:"",city:"",slot:"9:00 AM"}),campF=_cpf[0],setCampF=_cpf[1];
  var _emf=useState({patient:"",blood:"O+",hosp:"",units:1,urgency:"urgent"}),emF=_emf[0],setEmF=_emf[1];
  var _drk=useState(function(){try{return localStorage.getItem("bc_dark")==="1";}catch(e){return false;}}()),dark=_drk[0],setDark=_drk[1];
  var _wno=useState(false),wnOpen=_wno[0],setWnOpen=_wno[1];
  var _tip=useState(0),tipIdx=_tip[0],setTipIdx=_tip[1];
  var _notif=useState([
    {id:1,msg:"New SOS: B- needed at Yashwantrao Hospital",type:"sos",read:false,time:"2h ago"},
    {id:2,msg:"City Blood Drive is in 4 days — book your slot!",type:"camp",read:false,time:"1h ago"},
    {id:3,msg:"You're eligible to donate again — it's been 8 weeks!",type:"info",read:false,time:"30m ago"},
  ]),notifs=_notif[0],setNotifs=_notif[1];
  var _nopen=useState(false),notifOpen=_nopen[0],setNotifOpen=_nopen[1];
  var _hist=useState([]),history=_hist[0],setHistory=_hist[1];
  var _histDate=useState(""),histDate=_histDate[0],setHistDate=_histDate[1];
  // AI chat state
  var _aiMsgs=useState([{role:"assistant",content:"Hi! 👋 I'm the BloodConnect Health Expert. I can help with anything about blood donation — eligibility, nutrition, what to expect, finding donors, or just general health questions. What would you like to know?"}]),aiMsgs=_aiMsgs[0],setAiMsgs=_aiMsgs[1];
  var _aiInput=useState(""),aiInput=_aiInput[0],setAiInput=_aiInput[1];
  var _aiLoading=useState(false),aiLoading=_aiLoading[0],setAiLoading=_aiLoading[1];
  var chatEndRef=useRef(null);

  // Tip auto-rotate
  useEffect(function(){
    var t=setInterval(function(){setTipIdx(function(i){return (i+1)%HEALTH_TIPS.length;});},4000);
    return function(){clearInterval(t);};
  },[]);

  // Fetch donors from API
  function fetchDonors(){
    fetch(API_BASE+"/donors")
      .then(function(res){return res.json();})
      .then(function(data){
        var mapped=data.map(function(d){
          return {
            id:d.id,
            name:d.name,
            blood:d.blood_type,
            phone:d.phone,
            city:d.city,
            donations:d.donations||0,
            last:d.last||"Never",
            avail:d.avail!==undefined?d.avail:true
          };
        });
        setDonors(mapped);
      })
      .catch(function(err){console.log("fetchDonors error:",err);});
  }

  useEffect(function(){
    fetchDonors();fetchSOS();fetchCamps();fetchStats();
    // Auto-login if phone stored
    var saved=null;try{saved=localStorage.getItem("bc_phone");}catch(e){}
    if(saved){loadProfile(saved);}
  },[]);

  function loadProfile(phone){
    fetch(API_BASE+"/user/"+encodeURIComponent(phone))
      .then(function(r){if(!r.ok){throw new Error("not found");}return r.json();})
      .then(function(data){
        setProfile({
          name:data.name||"",blood:data.blood_type||"O+",phone:data.phone||phone,
          city:data.city||"",age:data.age||"",gender:data.gender||"",
          weight:data.weight||"",donations:data.donations||0,
          joined:data.joined_at?new Date(data.joined_at).toLocaleDateString("en-IN",{month:"short",year:"numeric"}):"Mar 2026",
          pfp:data.pfp_url||null
        });
        setAuthPhone(phone);
        setShowLogin(false);
        try{localStorage.setItem("bc_phone",phone);}catch(e){}
      })
      .catch(function(){
        // Phone not in DB yet — new user, go to profile creation
        setProfile(Object.assign({},DEFAULT_PROFILE,{phone:phone}));
        setAuthPhone(phone);
        setShowLogin(false);
        setCreating(true);
        setEditP(Object.assign({},DEFAULT_PROFILE,{phone:phone}));
        setTab("profile");
        try{localStorage.setItem("bc_phone",phone);}catch(e){}
      });
  }

  function fetchSOS(){
    fetch(API_BASE+"/sos")
      .then(function(r){return r.json();})
      .then(function(data){
        var mapped=data.map(function(e){
          return {id:e.id,patient:e.patient,blood:e.blood_type,hosp:e.hospital,
                  units:e.units,urgency:e.urgency,status:e.status,posted:"Recently"};
        });
        setSos(mapped);
      })
      .catch(function(err){console.log("fetchSOS error:",err);});
  }

  function fetchCamps(){
    fetch(API_BASE+"/camps")
      .then(function(r){return r.json();})
      .then(function(data){
        var mapped=data.map(function(camp){
          return {id:camp.id,name:camp.name,date:camp.date,location:camp.location,
                  slots:camp.total_slots,booked:camp.booked_slots,time:camp.time};
        });
        setCamps(mapped);
      })
      .catch(function(err){console.log("fetchCamps error:",err);});
  }

  // Scroll AI to bottom
  useEffect(function(){
    if(profile.phone){fetchHistory();}
  },[profile.phone]);

  useEffect(function(){
    if(chatEndRef.current) chatEndRef.current.scrollIntoView({behavior:"smooth"});
  },[aiMsgs]);

  function toast$(msg,type){setToast({msg:msg,type:type||"ok"});setTimeout(function(){setToast(null);},3200);}
  function go(t){setTab(t);setDrawer(false);}

  var unreadCount = notifs.filter(function(n){return !n.read;}).length;
  var profileFilled = profile.name && profile.blood;

  function markAllRead(){setNotifs(function(ns){return ns.map(function(n){return Object.assign({},n,{read:true});});});}

  function fetchStats(){
    fetch(API_BASE+"/admin/stats")
      .then(function(r){return r.json();})
      .then(function(data){setStats(data);})
      .catch(function(err){console.log("fetchStats error:",err);});
  }

  function fetchHistory(){
    if(!profile.phone) return;
    fetch(API_BASE+"/donations/"+profile.phone)
      .then(function(r){return r.json();})
      .then(function(data){
        var mapped=data.map(function(d){
          var dt=new Date(d.date);
          return {id:d.id,date:d.date,label:isNaN(dt)?d.date:dt.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})};
        });
        setHistory(mapped);
      })
      .catch(function(err){console.log("fetchHistory error:",err);});
  }

  function addHistory(dateStr){
    if(!dateStr){toast$("Pick a date","err");return;}
    var d=new Date(dateStr);
    if(isNaN(d)){toast$("Invalid date","err");return;}
    if(!profile.phone){toast$("Save your profile first","err");return;}
    fetch(API_BASE+"/donation",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({user_phone:profile.phone,date:dateStr,notes:""})})
      .then(function(){
        fetchHistory();
        setHistDate("");
        setProfile(function(p){return Object.assign({},p,{donations:(p.donations||0)+1});});
        toast$("Donation logged!");
      })
      .catch(function(err){console.log("addHistory error:",err);toast$("Failed to log. Try again.","err");});
  }

  function deleteHistory(id){
    fetch(API_BASE+"/donation/"+id,{method:"DELETE"})
      .then(function(){
        fetchHistory();
        setProfile(function(p){return Object.assign({},p,{donations:Math.max(0,(p.donations||1)-1)});});
      })
      .catch(function(err){console.log("deleteHistory error:",err);});
  }

  async function sendAI() {
    var msg=aiInput.trim();
    if(!msg||aiLoading) return;
    setAiInput("");
    var userMsg={role:"user",content:msg};
    setAiMsgs(function(m){return [...m,userMsg];});
    setAiLoading(true);

    var contextInfo = profile.name
      ? "User profile: Name="+profile.name+", Blood type="+profile.blood+(profile.city?", City="+profile.city:"")+(profile.donations?", Donations="+profile.donations:"")+"."
      : "User has not set up a profile yet.";

    try {
      var res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          system:"You are the BloodConnect Health Expert. Never mention AI or language models. You are an in-house health tool., a blood donation app for Pune and Pimpri-Chinchwad, India. Help users with questions about blood donation eligibility, nutrition, what to expect, blood types, compatibility, health tips, and nearby resources. Keep answers concise (2-4 sentences max unless a list is needed), friendly, and practical. Use simple English. If asked something off-topic, gently redirect to blood donation topics. "+contextInfo,
          messages:aiMsgs.concat(userMsg).map(function(m){return {role:m.role,content:m.content};})
        })
      });
      var data=await res.json();
      var reply=(data.content&&data.content[0]&&data.content[0].text)||"Sorry, I couldn't get a response. Please try again.";
      setAiMsgs(function(m){return [...m,{role:"assistant",content:reply}];});
    } catch(e) {
      setAiMsgs(function(m){return [...m,{role:"assistant",content:"Connection error. Please check your internet and try again."}];});
    }
    setAiLoading(false);
  }

  function shareCamp(c){
    var text="🩸 BloodConnect — "+c.name+"\n📍 "+c.location+"\n📅 "+c.date+" · "+c.time+"\n\nJoin us! Download BloodConnect.";
    var url="https://wa.me/?text="+encodeURIComponent(text);
    window.open(url,"_blank");
  }

  /* Theme tokens */
  var tbg    = dark?"#0a0a0a":"#f7f5ff";
  var tcard  = dark?"#141414":"#ffffff";
  var tbdr   = dark?"rgba(255,255,255,0.08)":"rgba(220,210,240,0.7)";
  var ttext  = dark?"#ffffff":"#0f0f14";
  var tsub   = dark?"#888888":"#9ca3af";
  var tmuted = dark?"#555555":"#bbb3cc";
  var tinp   = dark?"#1c1c1c":"#fdfcff";
  var tinpTxt= dark?"#ffffff":"#0f0f14";
  var tchip  = dark?"#1f1f1f":"#faf8ff";
  var tnav   = dark?"rgba(10,10,10,0.97)":"rgba(255,255,255,0.97)";
  var thdr   = dark?"rgba(10,10,10,0.92)":"rgba(247,245,255,0.92)";

  var curTip = HEALTH_TIPS[tipIdx];
  var lastDonation = history.length>0?history[0].date:(profile.donations>0?null:null);
  var nextEligible = lastDonation?getNextEligible(lastDonation):null;
  var daysLeft = nextEligible?daysUntil(nextEligible):null;

  // ── LOGIN SCREEN ──
  if(showLogin){
    return (
      <div style={{minHeight:"100vh",background:tbg,fontFamily:"'Geist',sans-serif",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
        <style>{CSS}</style>
        <div style={{width:"100%",maxWidth:380}}>
          <div style={{textAlign:"center",marginBottom:36}}>
            <div style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:72,height:72,borderRadius:24,background:red+"12",marginBottom:16}}>
              <BloodDrop s={36} c={red}/>
            </div>
            <div style={{fontSize:28,fontWeight:800,color:ttext,letterSpacing:-0.5}}>BloodConnect</div>
            <div style={{fontSize:14,color:tsub,marginTop:6}}>Enter your phone number to continue</div>
          </div>
          <Card bg={tcard} bd={tbdr} style={{padding:28}}>
            <Label tc={tsub}>PHONE NUMBER</Label>
            <Input
              type="tel"
              placeholder="e.g. 9876543210"
              value={loginPhone}
              bc={tbdr} bg={tinp} tc={tinpTxt}
              onChange={function(e){setLoginPhone(e.target.value.replace(/[^0-9+]/g,""));}}
              style={{marginBottom:16,fontSize:16}}
            />
            <Btn onClick={function(){
              if(!loginPhone||loginPhone.length<8){toast$("Enter a valid phone number","err");return;}
              setLoginLoading(true);
              loadProfile(loginPhone);
              setTimeout(function(){setLoginLoading(false);},3000);
            }} style={{width:"100%"}}>
              {loginLoading?"Loading...":"Continue"}
            </Btn>
            <div style={{textAlign:"center",marginTop:16,fontSize:12,color:tsub,lineHeight:1.6}}>
              New here? Enter your phone and we will set up your profile.
            </div>
          </Card>
          {toast&&<div style={{marginTop:16,background:toast.type==="err"?"#fee2e2":"#f0fdf4",border:"1px solid "+(toast.type==="err"?"#fca5a5":"#86efac"),borderRadius:12,padding:"10px 16px",fontSize:13,color:toast.type==="err"?red:"#16a34a",textAlign:"center"}}>{toast.msg}</div>}
        </div>
      </div>
    );
  }

  return (
    <div style={{minHeight:"100vh",background:tbg,fontFamily:"'Geist',sans-serif",transition:"background 0.3s",color:ttext}}>
      <style>{CSS}</style>

      {/* Toast */}
      {toast&&(
        <div style={{position:"fixed",top:14,left:"50%",transform:"translateX(-50%)",zIndex:2000,background:toast.type==="err"?"#fff1f2":"#f0fdf4",border:"1.5px solid "+(toast.type==="err"?"#fca5a5":"#86efac"),borderRadius:14,padding:"11px 16px",fontSize:13,fontWeight:600,color:toast.type==="err"?red:"#16a34a",boxShadow:"0 8px 28px rgba(0,0,0,0.11)",animation:"toastIn 0.28s cubic-bezier(.22,.68,0,1.2)",display:"flex",alignItems:"center",gap:7,whiteSpace:"nowrap"}}>
          <Ic d={toast.type==="err"?I.info:I.check} s={14} c={toast.type==="err"?red:"#16a34a"} w={2.2}/>{toast.msg}
        </div>
      )}

      {ticket&&<TicketModal ticket={ticket} onClose={function(){setTicket(null);}}/>}
      <Drawer open={drawer} onClose={function(){setDrawer(false);}} tab={tab} go={go} dark={dark} tcard={tcard} tbdr={tbdr} ttext={ttext} tsub={tsub}/>

      {/* Notification panel */}
      {notifOpen&&(
        <div onClick={function(){setNotifOpen(false);}} style={{position:"fixed",inset:0,zIndex:800,background:"rgba(0,0,0,0.3)",backdropFilter:"blur(2px)"}}>
          <div onClick={function(e){e.stopPropagation();}} style={{position:"absolute",top:58,right:12,width:310,background:tcard,borderRadius:20,boxShadow:"0 20px 60px rgba(0,0,0,0.2)",border:"1px solid "+tbdr,animation:"scaleIn 0.2s ease",overflow:"hidden"}}>
            <div style={{padding:"14px 16px",borderBottom:"1px solid "+tbdr,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{fontWeight:700,fontSize:14,color:ttext}}>Notifications</span>
              <button onClick={markAllRead} className="btn" style={{fontSize:11,color:red,fontWeight:600,background:"transparent",border:"none",cursor:"pointer"}}>Mark all read</button>
            </div>
            {notifs.map(function(n){
              var ic=n.type==="sos"?I.sos:n.type==="camp"?I.camps:I.info;
              var col=n.type==="sos"?red:n.type==="camp"?"#f97316":"#3b82f6";
              return (
                <div key={n.id} style={{padding:"12px 16px",borderBottom:"1px solid "+tbdr,display:"flex",gap:10,alignItems:"flex-start",background:n.read?"transparent":(dark?"transparent":red+"05")}}>
                  <div style={{width:32,height:32,borderRadius:10,background:col+"14",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2}}>
                    <Ic d={ic} s={15} c={col} w={2}/>
                  </div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:12,color:ttext,lineHeight:1.5,fontWeight:n.read?400:600}}>{n.msg}</div>
                    <div style={{fontSize:10,color:tsub,marginTop:3}}>{n.time}</div>
                  </div>
                  {!n.read&&<div style={{width:7,height:7,borderRadius:"50%",background:red,flexShrink:0,marginTop:5}}/>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Header */}
      <header style={{position:"sticky",top:0,zIndex:400,background:thdr,backdropFilter:"blur(18px)",padding:"10px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"1px solid "+tbdr,boxShadow:dark?"none":"0 1px 16px rgba(100,80,160,0.06)"}}>
        <HamBtn open={drawer} onClick={function(){setDrawer(function(v){return !v;});}} tcard={tcard} tbdr={tbdr}/>
        <button onClick={function(){go("home");}} className="btn" style={{background:"transparent",border:"none",display:"flex",alignItems:"center",gap:7}}>
          <div style={{flexShrink:0}}><BloodDrop s={20} c={red}/></div>
          <span style={{fontSize:20,fontWeight:800,letterSpacing:-0.6}}><span style={{color:red}}>Blood</span><span style={{color:ttext}}>Connect</span></span>
        </button>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {/* Notification bell */}
          <button onClick={function(){setNotifOpen(function(v){return !v;});markAllRead();}} className="btn" style={{width:34,height:34,borderRadius:10,border:"1.5px solid "+tbdr,background:tcard,display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
            <Ic d={I.bell} s={16} c={unreadCount>0?red:tsub} w={1.8}/>
            {unreadCount>0&&<span style={{position:"absolute",top:4,right:4,width:8,height:8,borderRadius:"50%",background:red,border:"2px solid "+tcard}}/>}
          </button>
          {/* Dark mode */}
          <button onClick={function(){setDark(function(d){var nd=!d;try{localStorage.setItem("bc_dark",nd?"1":"0");}catch(e){}return nd;});}} className="btn" style={{width:34,height:34,borderRadius:10,border:"1.5px solid "+tbdr,background:tcard,display:"flex",alignItems:"center",justifyContent:"center"}}>
            <Ic d={dark?I.sun:I.moon} s={17} c={tsub} w={1.8}/>
          </button>
          {/* Profile */}
          <button onClick={function(){go("profile");}} className="btn" style={{width:34,height:34,borderRadius:"50%",background:profileFilled?"transparent":"linear-gradient(135deg,#e0d8f0,#d0c8e8)",border:profileFilled?"2px solid "+red:"none",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:(profileFilled&&!dark)?"0 3px 12px "+red+"33":"none"}}>
            {profileFilled?<Avatar name={profile.name} size={34} color={red} pfp={profile.pfp}/>:<Ic d={I.profile} s={16} c="#9580bb" w={2}/>}
          </button>
        </div>
      </header>

      <main style={{maxWidth:1100,margin:"0 auto",padding:"18px 14px 100px"}}>

        {/* ═══ HOME ═══ */}
        {tab==="home"&&(
          <div className="page">
            {/* Hero */}
            <div style={{background:dark?"#141414":"linear-gradient(135deg,"+red+" 0%,#ff4500 60%,#ff6b35 100%)",borderRadius:24,padding:"26px 22px 28px",marginBottom:14,border:dark?"1px solid "+tbdr:"none",boxShadow:dark?"none":"0 16px 44px "+red+"33",position:"relative",overflow:"hidden"}}>
              <div style={{position:"absolute",right:-40,top:-40,width:160,height:160,borderRadius:"50%",background:dark?"rgba(255,255,255,0.04)":"rgba(255,255,255,0.06)"}}/>
              <div style={{display:"inline-flex",alignItems:"center",gap:6,background:dark?tchip:"rgba(255,255,255,0.16)",borderRadius:99,padding:"4px 12px",marginBottom:12}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:dark?red:"#fff"}}/>
                <span style={{fontSize:11,color:dark?ttext:"#fff",fontWeight:500}}>Saving lives in Pune &amp; Pimpri</span>
              </div>
              <div style={{fontSize:32,fontWeight:800,color:dark?ttext:"#fff",lineHeight:1.15,marginBottom:8,letterSpacing:-0.8}}>Give blood.<br/><span style={{opacity:0.85,fontWeight:400,fontSize:28}}>Save lives today.</span></div>
              <div style={{fontSize:13,color:dark?tsub:"rgba(255,255,255,0.75)",marginBottom:22,lineHeight:1.7,maxWidth:270}}>One donation saves up to 3 lives. It takes just 10 minutes.</div>
              <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
                <button className="btn" onClick={function(){go("reg");}} style={{background:dark?red:"#fff",border:"none",borderRadius:99,padding:"12px 20px",color:dark?"#fff":red,fontWeight:700,fontSize:13,cursor:"pointer",display:"inline-flex",alignItems:"center",gap:7,fontFamily:"'Geist',sans-serif"}}>
                  <BloodDrop s={14} c={red}/> Donate Now
                </button>
                <button className="btn" onClick={function(){go("ai");}} style={{background:dark?tchip:"rgba(255,255,255,0.16)",border:"1px solid "+(dark?tbdr:"rgba(255,255,255,0.3)"),borderRadius:99,padding:"12px 20px",color:dark?ttext:"#fff",fontWeight:600,fontSize:13,cursor:"pointer",fontFamily:"'Geist',sans-serif",display:"inline-flex",alignItems:"center",gap:7}}>
                  <Ic d={I.sparkle} s={14} c="#fff" w={2}/> Ask AI
                </button>
              </div>
            </div>

            {/* Health tip carousel */}
            <div style={{borderRadius:18,marginBottom:14,overflow:"hidden"}}>
              <div key={tipIdx} style={{background:dark?tcard:curTip.col+"0d",borderRadius:18,padding:"14px 16px",border:"1px solid "+(dark?tbdr:curTip.col+"33"),display:"flex",alignItems:"center",gap:12,animation:"fadeUp 0.3s ease both"}}>
                <div style={{fontSize:28,flexShrink:0}}>{curTip.icon}</div>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,letterSpacing:1.5,color:dark?tsub:curTip.col,fontWeight:700,marginBottom:3}}>HEALTH TIP</div>
                  <div style={{fontSize:12,color:ttext,lineHeight:1.6,fontWeight:500}}>{curTip.tip}</div>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:4,flexShrink:0}}>
                  {HEALTH_TIPS.map(function(_,i){
                    return <div key={i} style={{width:6,height:6,borderRadius:"50%",background:i===tipIdx?(dark?tsub:curTip.col):tbdr,transition:"background 0.3s"}}/>;
                  })}
                </div>
              </div>
            </div>

            {/* What's New */}
            <div style={{marginBottom:14}}>
              <button onClick={function(){setWnOpen(function(v){return !v;});}} className="btn" style={{width:"100%",background:tcard,border:"1px solid "+tbdr,borderRadius:wnOpen?"16px 16px 0 0":"16px",padding:"12px 16px",display:"flex",alignItems:"center",gap:10,textAlign:"left",fontFamily:"Geist,sans-serif",cursor:"pointer"}}>
                <div style={{width:34,height:34,borderRadius:10,background:dark?tchip:"#7c3aed14",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={I.sparkle} s={16} c="#7c3aed" w={1.8}/></div>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:ttext}}>{"What's New in BloodConnect"}</div>
                  <div style={{fontSize:11,color:tsub,marginTop:1}}>Fixes, improvements and new features</div>
                </div>
                <div style={{transform:wnOpen?"rotate(180deg)":"rotate(0deg)",transition:"transform 0.22s",flexShrink:0}}><Ic d={I.chevron} s={18} c={tsub} w={2}/></div>
              </button>
              {wnOpen&&(
                <div style={{background:tcard,borderRadius:"0 0 16px 16px",border:"1px solid "+tbdr,borderTop:"none",padding:"4px 0 6px"}}>
                  {UPDATES.map(function(u,i){
                    return (
                      <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"10px 16px",borderBottom:i<UPDATES.length-1?"1px solid "+tbdr:"none"}}>
                        <div style={{width:28,height:28,borderRadius:8,background:dark?tchip:u.col+"12",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}><Ic d={I[u.ic]} s={13} c={dark?tsub:u.col} w={2}/></div>
                        <div style={{flex:1}}>
                          <span style={{fontSize:9,fontWeight:700,letterSpacing:1,color:dark?tsub:u.col,background:dark?tchip:u.col+"12",borderRadius:99,padding:"2px 7px",display:"inline-block",marginBottom:4}}>{u.tag}</span>
                          <div style={{fontSize:12,color:ttext,lineHeight:1.55}}>{u.msg}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {/* Stats */}
            <div className="sg" style={{marginBottom:14}}>
              {[
                {label:"Total Donors",value:stats.total_donors.toLocaleString(),icon:I.donors,col:red},
                {label:"Lives Saved", value:stats.lives_saved.toLocaleString(),icon:I.heart,col:"#f43f5e"},
                {label:"Active Camps",value:String(stats.total_camps),icon:I.camps,col:"#f97316"},
                {label:"Units Given", value:stats.total_donations.toLocaleString(),icon:I.syringe,col:red},
              ].map(function(s,i){
                return (
                  <div key={s.label} style={{background:tcard,borderRadius:18,padding:"14px",boxShadow:dark?"none":"0 2px 12px rgba(100,80,160,0.07)",border:"1px solid "+tbdr,display:"flex",alignItems:"center",gap:11,animation:"fadeUp 0.32s "+(i*0.07)+"s both"}}>
                    <div style={{width:40,height:40,borderRadius:12,background:dark?tchip:s.col+"12",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={s.icon} s={20} c={dark?tsub:s.col} w={1.8}/></div>
                    <div>
                      <div style={{fontFamily:"'Geist Mono',monospace",fontSize:20,fontWeight:600,color:s.col,letterSpacing:-0.5}}>{s.value}</div>
                      <div style={{fontSize:10.5,color:tsub,marginTop:1}}>{s.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick actions */}
            <div style={{display:"flex",gap:8,marginBottom:14,overflowX:"auto",paddingBottom:2}}>
              {[
                {label:"Hospitals",  icon:I.hospital2,id:"hospitals",col:"#059669"},
                {label:"My History", icon:I.history,  id:"history",  col:"#7c3aed"},
                {label:"Health Expert",    icon:I.sparkle,  id:"ai",       col:"#3b82f6"},
                {label:"Register",   icon:I.reg,      id:"reg",      col:red},
              ].map(function(q){
                return (
                  <button key={q.id} onClick={function(){go(q.id);}} className="btn" style={{flexShrink:0,background:tcard,border:"1px solid "+tbdr,borderRadius:14,padding:"11px 14px",display:"flex",flexDirection:"column",alignItems:"center",gap:5,cursor:"pointer",minWidth:74}}>
                    <div style={{width:34,height:34,borderRadius:10,background:q.col+"12",display:"flex",alignItems:"center",justifyContent:"center"}}><Ic d={q.icon} s={17} c={q.col} w={1.8}/></div>
                    <span style={{fontSize:10,fontWeight:600,color:ttext}}>{q.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Blood stock */}
            <Card bg={tcard} bd={tbdr}>
              <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:12,display:"flex",alignItems:"center",gap:7}}><Ic d={I.stats} s={16} c={red} w={2}/> Blood Stock Levels</div>
              <div className="stk">
                {BTS.map(function(bt,i){
                  var pct=[72,45,88,30,95,20,65,55][i];
                  var col=pct>70?"#16a34a":pct>40?"#d97706":red;
                  return (
                    <div key={bt} style={{background:tchip,borderRadius:12,padding:"10px 12px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
                        <span style={{fontFamily:"'Geist Mono',monospace",fontWeight:600,fontSize:14,color:ttext}}>{bt}</span>
                        <span style={{fontSize:11,color:col,fontWeight:600}}>{pct}%</span>
                      </div>
                      <Bar pct={pct} delay={i*0.06}/>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* SOS preview */}
            <Card bg={tcard} bd={tbdr}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <div style={{fontWeight:700,fontSize:14,color:ttext,display:"flex",alignItems:"center",gap:7}}><Ic d={I.sos} s={16} c={red} w={2}/> Live SOS</div>
                <button onClick={function(){go("sos");}} className="btn" style={{background:"transparent",border:"1.5px solid "+red,borderRadius:99,color:red,fontSize:11,padding:"4px 12px",fontWeight:700,display:"flex",alignItems:"center",gap:4,fontFamily:"'Geist',sans-serif"}}>
                  View all <Ic d={I.arrow} s={12} c={red} w={2.2}/>
                </button>
              </div>
              {sos.slice(0,2).map(function(e){
                var canHelp=profileFilled&&COMPAT[e.blood]&&COMPAT[e.blood].take.includes(profile.blood);
                var sosBg=dark?"#1c1c1c":(e.urgency==="critical"?"#fff1f2":"#fffbeb");
                return (
                  <div key={e.id} style={{padding:"12px 14px",borderRadius:16,marginBottom:8,background:sosBg,border:"1.5px solid "+(e.urgency==="critical"?"#fca5a5":"#fde68a")}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:canHelp?8:0}}>
                      <div>
                        <div style={{fontWeight:600,fontSize:14,color:ttext}}>{e.patient}</div>
                        <div style={{fontSize:11,color:tsub,marginTop:2,display:"flex",alignItems:"center",gap:4}}><Ic d={I.hosp} s={11} c={tmuted} w={1.8}/>{e.hosp}</div>
                        <div style={{marginTop:5}}><Pill urgency={e.urgency}/></div>
                      </div>
                      <BloodBadge type={e.blood} lg/>
                    </div>
                    {canHelp&&(
                      <div style={{background:dark?tchip:("linear-gradient(135deg,"+red+"14,"+red+"08)"),border:"1px solid "+(dark?tbdr:red+"33"),borderRadius:10,padding:"6px 10px",display:"flex",alignItems:"center",gap:6,marginTop:6}}>
                        <BloodDrop s={14} c={red}/>
                        <span style={{fontSize:11,fontWeight:700,color:dark?tsub:red}}>You Match! Your {profile.blood} can help this patient.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>

            {/* AI teaser */}
            <div onClick={function(){go("ai");}} className="card" style={{background:dark?tcard:"linear-gradient(135deg,#1d1440,#3b1fa8)",border:dark?"1px solid "+tbdr:"none",borderRadius:20,padding:"18px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",boxShadow:"none",marginBottom:12}}>
              <div>
                <div style={{fontSize:15,fontWeight:700,color:"#fff",marginBottom:3}}>Ask Health Expert</div>
                <div style={{fontSize:12,color:"rgba(255,255,255,0.7)"}}>Blood type questions, tips, eligibility &amp; more</div>
              </div>
              <div style={{width:44,height:44,borderRadius:14,background:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <Ic d={I.sparkle} s={22} c="#fff" w={1.8}/>
              </div>
            </div>
          </div>
        )}

        {/* ═══ DONORS ═══ */}
        {tab==="donors"&&(
          <div className="page">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18}}>
              <SectionHead title="Donors" sub="Find available donors near you" tc={ttext} sc={tsub}/>
              <Select value={filterBT} onChange={function(e){setFBT(e.target.value);}} bc={tbdr} bg={tinp} tc={tinpTxt} style={{width:112,padding:"9px 12px",marginTop:4}}>
                <option value="">All</option>{BTS.map(function(bt){return <option key={bt}>{bt}</option>;})}
              </Select>
            </div>
            <div className="dg">
              {donors.filter(function(d){return !filterBT||d.blood===filterBT;}).map(function(d,i){
                var canHelp=profileFilled&&COMPAT[d.blood]&&COMPAT[d.blood].give.includes(profile.blood);
                return (
                  <div key={d.id} className="card" style={{background:tcard,borderRadius:20,padding:16,border:"1px solid "+tbdr,marginBottom:0,animation:"fadeUp 0.32s "+(i*0.07)+"s both"}}>
                    <div style={{display:"flex",alignItems:"center",gap:11,marginBottom:12}}>
                      <Avatar name={d.name}/>
                      <div style={{flex:1}}>
                        <div style={{fontWeight:700,fontSize:14,color:ttext}}>{d.name}</div>
                        <div style={{fontSize:11,color:tsub,marginTop:2,display:"flex",alignItems:"center",gap:4}}><Ic d={I.map} s={11} c={tmuted} w={1.8}/>{d.city}</div>
                      </div>
                      <BloodBadge type={d.blood}/>
                    </div>
                    {canHelp&&<div style={{background:dark?tchip:red+"10",border:"1px solid "+(dark?tbdr:red+"30"),borderRadius:10,padding:"5px 10px",marginBottom:10,fontSize:11,color:dark?tsub:red,fontWeight:600,display:"flex",alignItems:"center",gap:5}}><BloodDrop s={12} c={red}/> Your blood is compatible!</div>}
                    <div style={{height:1,background:"linear-gradient(90deg,transparent,"+tbdr+",transparent)",marginBottom:12}}/>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}>
                      {[[I.badge,"Donations",d.donations],[I.cal,"Last Donated",d.last],[I.check,"Status",d.avail?"Available":"Resting"],[I.map,"City",d.city]].map(function(row){
                        return (
                          <div key={row[1]} style={{background:tchip,borderRadius:10,padding:"8px 10px"}}>
                            <div style={{fontSize:9,letterSpacing:1.5,color:tsub,fontWeight:600,display:"flex",alignItems:"center",gap:3,marginBottom:3}}><Ic d={row[0]} s={10} c={tsub} w={2}/>{row[1].toUpperCase()}</div>
                            <div style={{fontSize:12,fontWeight:600,color:row[1]==="Status"?(row[2]==="Available"?"#16a34a":"#d97706"):ttext}}>{row[2]}</div>
                          </div>
                        );
                      })}
                    <div style={{marginTop:8}}>
                      <button onClick={function(){toast$("Request sent to "+d.name+"! They will reach out if available.");}} className="btn" style={{width:"100%",background:d.avail?"linear-gradient(135deg,"+red+",#ff4500)":tchip,border:d.avail?"none":"1px solid "+tbdr,borderRadius:12,padding:"10px",color:d.avail?"#fff":tsub,fontSize:12,fontWeight:600,fontFamily:"Geist,sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:6,cursor:d.avail?"pointer":"not-allowed",opacity:d.avail?1:0.6}}>
                        <Ic d={I.phone} s={13} c={d.avail?"#fff":tsub} w={2}/> {d.avail?"Request Contact":"Currently Unavailable"}
                      </button>
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ REGISTER ═══ */}
        {tab==="reg"&&(
          <div className="page" style={{maxWidth:540,margin:"0 auto"}}>
            <SectionHead title="Become a Donor" sub="Join thousands of heroes saving lives every day." tc={ttext} sc={tsub}/>
            <Card bg={tcard} bd={tbdr}>
              {[{lbl:"Full Name",k:"name",type:"text",ph:"Your full name"},{lbl:"Phone Number",k:"phone",type:"tel",ph:"+91 XXXXX XXXXX"},{lbl:"City",k:"city",type:"text",ph:"Your city"}].map(function(f){
                return (
                  <div key={f.k} style={{marginBottom:14}}>
                    <Label tc={tsub}>{f.lbl.toUpperCase()}</Label>
                    <Input type={f.type} placeholder={f.ph} value={donorF[f.k]} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setDonorF(function(p){var n=Object.assign({},p);n[f.k]=v;return n;});}}/>
                  </div>
                );
              })}
              <div style={{marginBottom:18}}>
                <Label tc={tsub}>BLOOD TYPE</Label>
                <Select value={donorF.blood} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setDonorF(function(p){return Object.assign({},p,{blood:v});});}}>
                  {BTS.map(function(bt){return <option key={bt}>{bt}</option>;})}
                </Select>
              </div>
              <div style={{background:dark?"#1c1c1c":"#fef3f2",borderRadius:16,padding:"13px 16px",marginBottom:18,border:"1px solid "+(dark?"rgba(255,255,255,0.08)":"#fecaca")}}>
                <div style={{fontWeight:700,fontSize:12,color:dark?tsub:red,marginBottom:9,display:"flex",alignItems:"center",gap:6}}><Ic d={I.shield} s={13} c={red} w={2}/> Eligibility Checklist</div>
                {["Age 18–65","Weight ≥ 50 kg","No illness in last 2 weeks","Not pregnant or nursing","No tattoos in last 6 months"].map(function(c){
                  return <div key={c} style={{fontSize:12,color:tsub,display:"flex",alignItems:"center",gap:7,marginBottom:5}}><Ic d={I.check} s={12} c="#16a34a" w={2.5}/>{c}</div>;
                })}
              </div>
              <Btn onClick={function(){
                if(!donorF.name||!donorF.phone||!donorF.city){toast$("Fill all fields","err");return;}
                fetch(API_BASE+"/donor",{
                  method:"POST",
                  headers:{"Content-Type":"application/json"},
                  body:JSON.stringify({name:donorF.name,blood_type:donorF.blood,phone:donorF.phone,city:donorF.city})
                })
                .then(function(res){
                  if(!res.ok){throw new Error("Server error: "+res.status);}
                  return res.json();
                })
                .then(function(){
                  if(!profile.name) setProfile(function(p){return Object.assign({},p,{name:donorF.name,blood:donorF.blood,phone:donorF.phone,city:donorF.city});});
                  setDonorF({name:"",blood:"O+",phone:"",city:""});
                  toast$("Registered! Welcome to the BloodConnect family.");
                  fetchDonors();
                })
                .catch(function(err){
                  console.log("registerDonor error:",err);
                  toast$("Registration failed. Try again.","err");
                });
              }}><Ic d={I.reg} s={16} c="#fff" w={2}/> Register as Donor</Btn>
            </Card>
          </div>
        )}

        {/* ═══ CAMPS ═══ */}
        {tab==="camps"&&(
          <div className="page">
            <SectionHead title="Donation Camps" sub="Book a slot and get your ticket instantly." tc={ttext} sc={tsub}/>
            <Card bg={dark?"#1c1c1c":"#fef3f2"} bd={dark?"rgba(255,255,255,0.08)":"#fecaca"} style={{marginBottom:18}}>
              <div style={{fontWeight:700,fontSize:13,color:dark?tsub:red,marginBottom:12,display:"flex",alignItems:"center",gap:6}}><Ic d={I.profile} s={14} c={red} w={2}/> Your Details</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                {[{l:"Name",k:"name",p:"Your name"},{l:"Phone",k:"phone",p:"Phone number"},{l:"City",k:"city",p:"Your city"}].map(function(f){
                  return <div key={f.k}><Label tc={tsub}>{f.l.toUpperCase()}</Label><Input placeholder={f.p} value={campF[f.k]} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setCampF(function(p){var n=Object.assign({},p);n[f.k]=v;return n;});}}/></div>;
                })}
                <div><Label tc={tsub}>BLOOD TYPE</Label><Select value={campF.blood} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setCampF(function(p){return Object.assign({},p,{blood:v});});}}>
                  {BTS.map(function(bt){return <option key={bt}>{bt}</option>;})}
                </Select></div>
                <div style={{gridColumn:"1/-1"}}><Label tc={tsub}>TIME SLOT</Label><Select value={campF.slot} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setCampF(function(p){return Object.assign({},p,{slot:v});});}}>
                  {["9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM"].map(function(s){return <option key={s}>{s}</option>;})}
                </Select></div>
              </div>
            </Card>
            <div className="cg">
              {camps.map(function(c,i){
                var pct=Math.round((c.booked/c.slots)*100);
                var isB=booked.includes(c.id);
                var bc2=pct>80?red:pct>50?"#d97706":"#16a34a";
                var countdown=campCountdown(c.id);
                var cdColor=countdown==="Tomorrow!"?red:countdown==="Today!"?red:"#059669";
                return (
                  <div key={c.id} className="card" style={{background:tcard,borderRadius:20,padding:16,border:isB?"1.5px solid #86efac":"1px solid "+tbdr,marginBottom:0,animation:"fadeUp 0.32s "+(i*0.08)+"s both"}}>
                    <div style={{height:4,background:dark?"#222222":"#ede8f5",borderRadius:99,marginBottom:14,overflow:"hidden"}}>
                      <div style={{width:pct+"%","--w":pct+"%",height:"100%",background:bc2,borderRadius:99,animation:"barGrow 0.9s "+(i*0.1)+"s ease both"}}/>
                    </div>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                      <div style={{fontWeight:700,fontSize:15,color:ttext,flex:1}}>{c.name}</div>
                      <div style={{display:"flex",gap:6,alignItems:"center",flexShrink:0}}>
                        {/* Camp countdown badge */}
                        <span style={{background:cdColor+"14",border:"1px solid "+cdColor+"40",borderRadius:99,padding:"2px 8px",fontSize:10,color:cdColor,fontWeight:700}}>{countdown}</span>
                        {isB&&<span style={{background:dark?tchip:"#f0fdf4",border:"1px solid "+(dark?tbdr:"#86efac"),borderRadius:99,padding:"2px 9px",fontSize:10,color:dark?tsub:"#16a34a",fontWeight:700,display:"flex",alignItems:"center",gap:3}}><Ic d={I.check} s={10} c="#16a34a" w={2.5}/> Booked</span>}
                      </div>
                    </div>
                    {[[I.map,c.location],[I.cal,c.date],[I.clock,c.time]].map(function(row){
                      return <div key={row[1]} style={{display:"flex",gap:7,fontSize:12,color:tsub,marginBottom:5,alignItems:"center"}}><Ic d={row[0]} s={12} c={tsub} w={1.8}/>{row[1]}</div>;
                    })}
                    <div style={{fontFamily:"'Geist Mono',monospace",fontSize:11,color:tsub,marginBottom:10,fontWeight:500}}>{c.slots-c.booked} slots left</div>
                    <div style={{display:"flex",gap:8}}>
                      <Btn style={{flex:3,background:isB?(dark?tchip:"#f0fdf4"):undefined,color:isB?(dark?ttext:"#16a34a"):undefined,border:isB?("1px solid "+(dark?tbdr:"#86efac")):"none",boxShadow:"none"}} onClick={function(){
                        if(isB){setTicket({id:"BC-"+Math.random().toString(36).substr(2,5).toUpperCase(),name:campF.name||"You",blood:campF.blood,phone:campF.phone||"—",camp:c.name,date:c.date,slot:campF.slot});}
                        else{
                          if(!campF.name||!campF.phone||!campF.city){toast$("Fill your details first","err");return;}
                          fetch(API_BASE+"/camp-booking",{method:"POST",headers:{"Content-Type":"application/json"},
                            body:JSON.stringify({camp_id:c.id,user_name:campF.name,blood_type:campF.blood,phone:campF.phone,slot:campF.slot})})
                            .then(function(r){return r.json();})
                            .then(function(data){
                              setTicket({id:data.ticket_id,name:campF.name,blood:campF.blood,phone:campF.phone,camp:c.name,date:c.date,slot:campF.slot});
                              setBooked(function(p){return [...p,c.id];});
                              fetchCamps();
                              toast$("Slot booked! 🎉");
                            })
                            .catch(function(err){console.log("bookCamp error:",err);toast$("Booking failed. Try again.","err");});
                        }
                      }}>
                        <Ic d={I.ticket} s={15} c={isB?"#16a34a":"#fff"} w={1.8}/>{isB?"View My Ticket":"Book & Get Ticket"}
                      </Btn>
                      {/* WhatsApp share */}
                      <button onClick={function(){shareCamp(c);}} className="btn" style={{flex:1,background:dark?tchip:"#f0fdf4",border:"1px solid "+(dark?tbdr:"#86efac"),borderRadius:14,color:dark?tsub:"#16a34a",display:"flex",alignItems:"center",justifyContent:"center",gap:5,fontWeight:600,fontSize:12,fontFamily:"'Geist',sans-serif"}}>
                        <Ic d={I.share} s={14} c="#16a34a" w={2}/> Share
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ SOS ═══ */}
        {tab==="sos"&&(
          <div className="page">
            <SectionHead title="SOS Requests" sub="Critical blood needs — respond and save a life." tc={ttext} sc={tsub}/>
            <Card bg={dark?"#1c1c1c":"#fff1f2"} bd={dark?"rgba(255,255,255,0.08)":"#fecaca"} style={{marginBottom:18}}>
              <div style={{fontWeight:700,fontSize:13,color:dark?tsub:red,marginBottom:12,display:"flex",alignItems:"center",gap:6}}><Ic d={I.sos} s={14} c={red} w={2}/> Post Emergency Request</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                {[{l:"Patient Name",k:"patient",p:"Patient name"},{l:"Hospital",k:"hosp",p:"Hospital name"}].map(function(f){
                  return <div key={f.k}><Label tc={tsub}>{f.l.toUpperCase()}</Label><Input placeholder={f.p} value={emF[f.k]} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setEmF(function(p){var n=Object.assign({},p);n[f.k]=v;return n;});}}/></div>;
                })}
                <div><Label tc={tsub}>BLOOD TYPE</Label><Select value={emF.blood} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setEmF(function(p){return Object.assign({},p,{blood:v});});}}>
                  {BTS.map(function(bt){return <option key={bt}>{bt}</option>;})}
                </Select></div>
                <div><Label tc={tsub}>URGENCY</Label><Select value={emF.urgency} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setEmF(function(p){return Object.assign({},p,{urgency:v});});}}>
                  <option value="urgent">Urgent</option><option value="critical">Critical</option>
                </Select></div>
              </div>
              <Btn onClick={function(){
                if(!emF.patient||!emF.hosp){toast$("Fill all fields","err");return;}
                fetch(API_BASE+"/sos",{method:"POST",headers:{"Content-Type":"application/json"},
                  body:JSON.stringify({patient:emF.patient,blood_type:emF.blood,hospital:emF.hosp,
                    units:emF.units,urgency:emF.urgency,posted_by:profile.name||"Anonymous"})})
                  .then(function(r){return r.json();})
                  .then(function(){
                    fetchSOS();
                    setEmF({patient:"",blood:"O+",hosp:"",units:1,urgency:"urgent"});
                    setNotifs(function(ns){return [{id:Date.now(),msg:"New SOS: "+emF.blood+" needed at "+emF.hosp,type:"sos",read:false,time:"Just now"},...ns];});
                    toast$("Emergency posted! Notifying donors...");
                  })
                  .catch(function(err){console.log("postSOS error:",err);toast$("Failed to post. Try again.","err");});
              }}><Ic d={I.sos} s={15} c="#fff" w={2}/> Post Emergency Request</Btn>
            </Card>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {sos.map(function(e,i){
                var canHelp=profileFilled&&COMPAT[e.blood]&&COMPAT[e.blood].take.includes(profile.blood);
                var sosBg=dark?"#1c1c1c":(e.urgency==="critical"?"#fff1f2":"#fffbeb");
                var sosBd=dark?"rgba(255,255,255,0.08)":(e.urgency==="critical"?"#fca5a5":"#fde68a");
                return (
                  <div key={e.id} className="card" style={{background:sosBg,border:"1.5px solid "+sosBd,borderRadius:20,padding:16,marginBottom:0,animation:"fadeUp 0.32s "+(i*0.08)+"s both"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
                      <div>
                        <div style={{fontWeight:700,fontSize:16,color:ttext}}>{e.patient}</div>
                        <div style={{fontSize:11,color:tsub,marginTop:3,display:"flex",alignItems:"center",gap:5}}><Ic d={I.hosp} s={11} c={tmuted} w={1.8}/>{e.hosp}</div>
                        <div style={{fontSize:11,color:tsub,marginTop:3,display:"flex",alignItems:"center",gap:3}}><Ic d={I.clock} s={11} c={tmuted} w={1.8}/>{e.posted}</div>
                        <div style={{marginTop:7}}><Pill urgency={e.urgency}/></div>
                      </div>
                      <BloodBadge type={e.blood} lg/>
                    </div>
                    {canHelp&&(
                      <div style={{background:dark?tchip:red+"12",border:"1px solid "+(dark?tbdr:red+"33"),borderRadius:10,padding:"7px 12px",marginBottom:10,display:"flex",alignItems:"center",gap:7}}>
                        <BloodDrop s={14} c={red}/>
                        <span style={{fontSize:12,fontWeight:700,color:dark?tsub:red}}>You Match! Your {profile.blood} blood can help {e.patient}.</span>
                      </div>
                    )}
                    <Btn style={{background:e.status==="responding"?(dark?tchip:"#f0fdf4"):undefined,color:e.status==="responding"?(dark?ttext:"#16a34a"):undefined,border:e.status==="responding"?("1px solid "+(dark?tbdr:"#86efac")):"none",boxShadow:"none"}} onClick={function(){
                      fetch(API_BASE+"/sos/"+e.id,{method:"PATCH",headers:{"Content-Type":"application/json"},
                        body:JSON.stringify({status:"responding"})})
                        .then(function(){fetchSOS();toast$("Thank you! Family has been notified.");})
                        .catch(function(err){console.log("respondSOS error:",err);});
                    }}>
                      <Ic d={e.status==="responding"?I.check:I.heart} s={15} c={e.status==="responding"?"#16a34a":"#fff"} w={2}/>
                      {e.status==="responding"?"You're Helping — Thank you!":"I Can Help"}
                    </Btn>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ FINDER ═══ */}
        {tab==="finder"&&(
          <div className="page">
            <SectionHead title="Blood Finder" sub="Tap a type to see full compatibility." tc={ttext} sc={tsub}/>
            <div style={{display:"flex",flexWrap:"wrap",gap:7,marginBottom:22}}>
              {BTS.map(function(bt,i){
                var active=selBT===bt;
                return <button key={bt} onClick={function(){setSelBT(bt===selBT?null:bt);}} className="btn" style={{padding:"10px 16px",borderRadius:12,fontFamily:"'Geist Mono',monospace",fontWeight:600,fontSize:14,cursor:"pointer",background:active?"linear-gradient(135deg,"+red+",#ff4500)":(dark?"#1f1f1f":"#fff"),color:active?"#fff":red,border:"1.5px solid "+(active?"transparent":(dark?"rgba(255,255,255,0.12)":"#fecaca")),boxShadow:"none",transition:"all 0.18s",transform:active?"scale(1.1)":"scale(1)",animation:"fadeUp 0.28s "+(i*0.04)+"s both"}}>{bt}</button>;
              })}
            </div>
            {selBT?(
              <div style={{animation:"scaleIn 0.28s ease"}}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
                  <Card bg={dark?tcard:"#f0fdf4"} bd={dark?tbdr:"#86efac"} style={{marginBottom:0}}>
                    <div style={{fontWeight:700,fontSize:13,color:dark?tsub:"#16a34a",marginBottom:10,display:"flex",alignItems:"center",gap:6}}><Ic d={I.check} s={14} c="#16a34a" w={2.5}/> Donates To</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {COMPAT[selBT].give.map(function(bt,i){return <div key={bt} style={{background:dark?tchip:"#dcfce7",border:"1px solid "+(dark?tbdr:"#86efac"),borderRadius:10,padding:"8px 13px",fontFamily:"'Geist Mono',monospace",fontWeight:600,fontSize:15,color:dark?tsub:"#16a34a",animation:"scaleIn 0.18s "+(i*0.05)+"s both"}}>{bt}</div>;})}
                    </div>
                  </Card>
                  <Card bg={dark?"#1c1c1c":"#fef3f2"} bd={dark?"rgba(255,255,255,0.08)":"#fecaca"} style={{marginBottom:0}}>
                    <div style={{fontWeight:700,fontSize:13,color:red,marginBottom:10,display:"flex",alignItems:"center",gap:6}}><BloodDrop s={14} c={red}/> Receives From</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {COMPAT[selBT].take.map(function(bt,i){return <div key={bt} style={{background:dark?tchip:"#fff1f2",border:"1px solid "+(dark?tbdr:"#fecaca"),borderRadius:10,padding:"8px 13px",fontFamily:"'Geist Mono',monospace",fontWeight:600,fontSize:15,color:dark?tsub:red,animation:"scaleIn 0.18s "+(i*0.05)+"s both"}}>{bt}</div>;})}
                    </div>
                  </Card>
                </div>
                <Card bg={tcard} bd={tbdr}>
                  <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:12}}>Facts — <span style={{fontFamily:"'Geist Mono',monospace",color:red}}>{selBT}</span></div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                    {[{l:"Rarity",v:RARITIES[selBT],ic:I.star},{l:"Gives to",v:COMPAT[selBT].give.length+" types",ic:I.syringe},{l:"Receives from",v:COMPAT[selBT].take.length+" types",ic:I.drop}].map(function(row){
                      return <div key={row.l} style={{background:tchip,borderRadius:12,padding:"12px 10px",textAlign:"center"}}><Ic d={row.ic} s={20} c={tsub} w={1.8}/><div style={{fontSize:9,letterSpacing:1.5,color:tsub,fontWeight:600,margin:"6px 0 3px"}}>{row.l.toUpperCase()}</div><div style={{fontFamily:"'Geist Mono',monospace",fontWeight:600,fontSize:13,color:ttext}}>{row.v}</div></div>;
                    })}
                  </div>
                </Card>
              </div>
            ):(
              <div style={{textAlign:"center",padding:"56px 20px"}}>
                <div style={{display:"flex",justifyContent:"center",marginBottom:14,opacity:0.2,animation:"float 3s ease infinite"}}><BloodDrop s={68} c={red}/></div>
                <div style={{fontSize:18,fontWeight:700,color:tmuted}}>Select a blood type</div>
                <div style={{fontSize:12,marginTop:5,color:tmuted}}>Compatibility chart will appear here</div>
              </div>
            )}
          </div>
        )}

        {/* ═══ HOSPITALS ═══ */}
        {tab==="hospitals"&&(
          <div className="page">
            <SectionHead title="Nearby Blood Banks" sub="Blood banks &amp; hospitals in Pune / Pimpri area" tc={ttext} sc={tsub}/>
            <div style={{display:"flex",gap:8,marginBottom:14,padding:"10px 14px",background:dark?"#141414":"#faf5ff",borderRadius:16,border:"1px solid "+tbdr,alignItems:"center"}}>
              <Ic d={I.map} s={16} c={red} w={2}/>
              <span style={{fontSize:12,color:tsub}}>Distances from Pimpri-Chinchwad. Call ahead to confirm availability.</span>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {HOSPITALS.map(function(h,i){
                return (
                  <div key={i} className="card" style={{background:tcard,borderRadius:18,padding:"14px 16px",border:"1px solid "+tbdr,marginBottom:0,animation:"fadeUp 0.28s "+(i*0.06)+"s both",display:"flex",gap:14,alignItems:"flex-start"}}>
                    <div style={{width:42,height:42,borderRadius:13,background:dark?tchip:red+"12",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                      <Ic d={I.hosp} s={20} c={red} w={1.8}/>
                    </div>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:3}}>{h.name}</div>
                      <div style={{fontSize:11,color:tsub,marginBottom:6,display:"flex",alignItems:"center",gap:4}}><Ic d={I.map} s={10} c={tmuted} w={2}/>{h.addr}</div>
                      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                        <a href={"tel:"+h.phone} style={{textDecoration:"none"}}>
                          <div style={{display:"inline-flex",alignItems:"center",gap:5,background:dark?tchip:"#f0fdf4",border:"1px solid "+(dark?tbdr:"#86efac"),borderRadius:99,padding:"4px 10px",fontSize:11,color:dark?tsub:"#16a34a",fontWeight:600}}>
                            <Ic d={I.phone} s={10} c="#16a34a" w={2}/>{h.phone}
                          </div>
                        </a>
                        <div style={{display:"inline-flex",alignItems:"center",gap:5,background:dark?tchip:red+"10",border:"1px solid "+(dark?tbdr:red+"30"),borderRadius:99,padding:"4px 10px",fontSize:11,color:dark?tsub:red,fontWeight:600}}>
                          <Ic d={I.map} s={10} c={red} w={2}/>{h.dist}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ DONATION HISTORY ═══ */}
        {tab==="history"&&(
          <div className="page">
            <SectionHead title="My Donation History" sub="Log your donations and track your next eligible date." tc={ttext} sc={tsub}/>

            {/* Next eligible card */}
            {nextEligible&&(
              <div style={{background:dark?tcard:(daysLeft>0?"linear-gradient(135deg,#1d4ed8,#3b82f6)":"linear-gradient(135deg,"+red+",#ff4500)"),borderRadius:20,padding:"18px 20px",marginBottom:14,border:dark?"1px solid "+tbdr:"none",boxShadow:dark?"none":"0 8px 24px rgba(59,130,246,0.25)"}}>
                <div style={{fontSize:11,color:"rgba(255,255,255,0.7)",letterSpacing:1.5,fontWeight:600,marginBottom:4}}>NEXT ELIGIBLE DATE</div>
                <div style={{fontSize:22,fontWeight:800,color:"#fff",letterSpacing:-0.5}}>{nextEligible.toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}</div>
                <div style={{marginTop:8,fontSize:13,color:"rgba(255,255,255,0.85)",fontWeight:500}}>
                  {daysLeft>0?"⏳ "+daysLeft+" days to go — rest up and eat well!":daysLeft===0?"🎉 You're eligible today! Book a slot now.":"✅ You're eligible! Book a camp slot to donate."}
                </div>
              </div>
            )}

            {/* Add donation */}
            <Card bg={tcard} bd={tbdr}>
              <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:12,display:"flex",alignItems:"center",gap:7}}><Ic d={I.plus} s={15} c={red} w={2}/> Log a Donation</div>
              <Label tc={tsub}>DONATION DATE</Label>
              <div style={{display:"flex",gap:8,marginBottom:4}}>
                <div style={{flex:1}}>
                  <Input type="date" value={histDate} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){setHistDate(e.target.value);}} style={{colorScheme:"light"}}/>
                </div>
                <Btn onClick={function(){addHistory(histDate);}} style={{flex:"none",width:"auto",padding:"11px 18px"}}>
                  <Ic d={I.check} s={15} c="#fff" w={2.5}/> Log
                </Btn>
              </div>
              <div style={{fontSize:11,color:tsub,marginTop:4}}>Logging a donation updates your profile count &amp; eligible date.</div>
            </Card>

            {/* History list */}
            {history.length===0?(
              <div style={{textAlign:"center",padding:"36px 20px"}}>
                <div style={{fontSize:40,marginBottom:10,opacity:0.3}}>🩸</div>
                <div style={{fontSize:15,fontWeight:700,color:tmuted,marginBottom:6}}>No donations logged yet</div>
                <div style={{fontSize:12,color:tmuted}}>Add your first donation date above</div>
              </div>
            ):(
              <div>
                <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:10}}>Donation Log</div>
                {history.map(function(h,i){
                  var ne=getNextEligible(h.date);
                  var dl=ne?daysUntil(ne):null;
                  return (
                    <div key={h.id} style={{background:tcard,borderRadius:16,padding:"13px 16px",marginBottom:8,border:"1px solid "+tbdr,display:"flex",alignItems:"center",gap:12,animation:"fadeUp 0.24s "+(i*0.05)+"s both"}}>
                      <div style={{width:40,height:40,borderRadius:12,background:dark?tchip:red+"12",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                        <BloodDrop s={18} c={red}/>
                      </div>
                      <div style={{flex:1}}>
                        <div style={{fontWeight:700,fontSize:13,color:ttext}}>{h.label}</div>
                        <div style={{fontSize:11,color:tsub,marginTop:2}}>Next eligible: {ne?ne.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—"}{dl!==null&&dl>0?" (in "+dl+" days)":dl===0?" (today!)":""}</div>
                      </div>
                      <button onClick={function(){deleteHistory(h.id);}} className="btn" style={{background:"transparent",border:"1px solid "+tbdr,borderRadius:10,width:32,height:32,display:"flex",alignItems:"center",justifyContent:"center"}}>
                        <Ic d={I.trash} s={13} c={tsub} w={2}/>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ CONSULT ═══ */}
        {tab==="consult"&&(
          <div className="page">
            <SectionHead title="Consult a Doctor" sub="Free consultations for donors and families." tc={ttext} sc={tsub}/>
            <div className="cg" style={{marginBottom:18}}>
              {CONSULT_TYPES.map(function(ct,i){
                var active=consultF.type===ct.id;
                return <div key={ct.id} onClick={function(){setConsultF(function(p){return Object.assign({},p,{type:ct.id});});}} className="card" style={{background:active?ct.color+"0d":tcard,borderRadius:18,padding:"14px",cursor:"pointer",border:"1.5px solid "+(active?ct.color:tbdr),display:"flex",alignItems:"center",gap:12,marginBottom:0,animation:"fadeUp 0.28s "+(i*0.06)+"s both",transition:"all 0.18s"}}>
                  <div style={{width:38,height:38,borderRadius:12,background:ct.color+"14",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={ct.icon} s={19} c={ct.color} w={1.8}/></div>
                  <div style={{flex:1}}><div style={{fontWeight:700,fontSize:13,color:ttext}}>{ct.label}</div><div style={{fontSize:11,color:tsub,marginTop:1}}>{ct.desc}</div></div>
                  {active&&<div style={{width:8,height:8,borderRadius:"50%",background:ct.color,flexShrink:0}}/>}
                </div>;
              })}
            </div>
            <Card bg={tcard} bd={tbdr}>
              <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:14,display:"flex",alignItems:"center",gap:7}}><Ic d={I.cal} s={15} c="#3b82f6" w={2}/> Book Appointment</div>
              {[{lbl:"Your Name",k:"name",p:"Full name"},{lbl:"Phone Number",k:"phone",p:"+91 XXXXX XXXXX"}].map(function(f){
                return <div key={f.k} style={{marginBottom:12}}><Label tc={tsub}>{f.lbl.toUpperCase()}</Label><Input placeholder={f.p} value={consultF[f.k]} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setConsultF(function(p){var n=Object.assign({},p);n[f.k]=v;return n;});}}/></div>;
              })}
              <div style={{marginBottom:12}}><Label tc={tsub}>PREFERRED DATE</Label><Input type="date" value={consultF.date} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setConsultF(function(p){return Object.assign({},p,{date:v});});}} style={{colorScheme:"light"}}/></div>
              <div style={{marginBottom:16}}><Label tc={tsub}>NOTE / QUESTION (OPTIONAL)</Label><textarea value={consultF.note} onChange={function(e){var v=e.target.value;setConsultF(function(p){return Object.assign({},p,{note:v});});}} placeholder="Describe your concern..." style={{width:"100%",padding:"11px 14px",border:"1.5px solid "+tbdr,borderRadius:12,fontSize:13,background:tinp,color:tinpTxt,resize:"vertical",minHeight:80,fontFamily:"'Geist',sans-serif",transition:"all 0.18s"}}/></div>
              <Btn style={{background:dark?"linear-gradient(135deg,#1a2540,#1e3a5f)":("linear-gradient(135deg,#1d4ed8,#3b82f6)"),boxShadow:"none"}} onClick={function(){
                if(!consultF.name||!consultF.phone||!consultF.date){toast$("Fill all fields","err");return;}
                var ct=CONSULT_TYPES.find(function(ct){return ct.id===consultF.type;});
                fetch(API_BASE+"/consult",{method:"POST",headers:{"Content-Type":"application/json"},
                  body:JSON.stringify({type:consultF.type,name:consultF.name,phone:consultF.phone,date:consultF.date,note:consultF.note})})
                  .then(function(r){return r.json();})
                  .then(function(data){
                    setConsultDone(function(p){return [{id:data.id,type:consultF.type,name:consultF.name,phone:consultF.phone,date:consultF.date,note:consultF.note,ctLabel:ct?ct.label:""},...p];});
                    setConsultF(function(p){return Object.assign({},p,{name:"",phone:"",date:"",note:""});});
                    toast$("Appointment booked! Doctor will call you.");
                  })
                  .catch(function(err){console.log("bookConsult error:",err);toast$("Booking failed. Try again.","err");});
              }}><Ic d={I.check} s={15} c="#fff" w={2.5}/> Book Consultation</Btn>
            </Card>
            {consultDone.length>0&&(
              <div>
                <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:10,marginTop:4}}>Your Appointments</div>
                {consultDone.map(function(cd,i){
                  return <div key={cd.id} style={{background:dark?tcard:"linear-gradient(135deg,#eff6ff,#dbeafe)",border:"1px solid "+(dark?tbdr:"#93c5fd"),borderRadius:16,padding:"13px 14px",marginBottom:8,display:"flex",gap:12,alignItems:"center",animation:"fadeUp 0.28s "+(i*0.06)+"s both"}}>
                    <div style={{width:38,height:38,borderRadius:12,background:dark?tchip:"#dbeafe",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={I.doctor} s={18} c="#3b82f6" w={2}/></div>
                    <div style={{flex:1}}><div style={{fontWeight:700,fontSize:13,color:"#1d4ed8"}}>{cd.ctLabel}</div><div style={{fontSize:11,color:tsub,marginTop:2}}>{cd.name} · {cd.date}</div></div>
                    <span style={{background:dark?tchip:"#dbeafe",border:"1px solid "+(dark?tbdr:"#93c5fd"),borderRadius:99,padding:"2px 9px",fontSize:10,color:dark?tsub:"#1d4ed8",fontWeight:700}}>Booked</span>
                  </div>;
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ FAQ ═══ */}
        {tab==="faq"&&(
          <div className="page">
            <SectionHead title="FAQ & Myths" sub="Everything you need to know about donating blood." tc={ttext} sc={tsub}/>
            <div style={{background:dark?tcard:"linear-gradient(135deg,"+red+",#ff4500)",border:dark?"1px solid "+tbdr:"none",borderRadius:20,padding:"16px 18px",marginBottom:18,display:"flex",alignItems:"center",gap:14}}>
              <div style={{width:44,height:44,borderRadius:14,background:"rgba(255,255,255,0.18)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={I.shield} s={22} c="#fff" w={1.8}/></div>
              <div><div style={{fontWeight:800,fontSize:15,color:"#fff",letterSpacing:-0.3}}>{'Don\'t let myths stop you.'}</div><div style={{fontSize:12,color:"rgba(255,255,255,0.75)",marginTop:2}}>We bust the top misconceptions about blood donation below.</div></div>
            </div>
            {FAQS.map(function(faq,i){
              var isOpen=openFaq===i;
              return (
                <div key={i} className="card" style={{background:tcard,borderRadius:18,marginBottom:8,border:"1px solid "+(isOpen?(faq.myth?red+"44":"#86efac"):tbdr),overflow:"hidden",cursor:"pointer",animation:"fadeUp 0.28s "+(i*0.04)+"s both",padding:0}}>
                  <div onClick={function(){setOpenFaq(isOpen?null:i);}} style={{padding:"14px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
                    <div style={{display:"flex",alignItems:"center",gap:10,flex:1}}>
                      <span style={{fontSize:9,fontWeight:700,letterSpacing:1,borderRadius:99,padding:"2px 8px",background:faq.myth?red+"12":"rgba(16,163,74,0.08)",color:dark?tsub:(faq.myth?red:"#16a34a"),flexShrink:0}}>{faq.label}</span>
                      <span style={{fontSize:13,fontWeight:600,color:ttext,lineHeight:1.4}}>{faq.q}</span>
                    </div>
                    <div style={{transform:isOpen?"rotate(180deg)":"rotate(0deg)",transition:"transform 0.22s",flexShrink:0}}><Ic d={I.chevron} s={18} c={tsub} w={2}/></div>
                  </div>
                  {isOpen&&(
                    <div style={{padding:"0 16px 16px",animation:"slideDown 0.2s ease"}}>
                      <div style={{height:1,background:"linear-gradient(90deg,transparent,"+tbdr+",transparent)",marginBottom:12}}/>
                      <div style={{fontSize:13,color:ttext,lineHeight:1.75}}>{faq.a}</div>
                      {faq.myth&&<div style={{marginTop:10,background:dark?tchip:"#f0fdf4",border:"1px solid "+(dark?tbdr:"#86efac"),borderRadius:12,padding:"9px 12px",display:"flex",alignItems:"center",gap:7}}><Ic d={I.check} s={14} c="#16a34a" w={2.5}/><span style={{fontSize:12,color:"#16a34a",fontWeight:600}}>{'This is a myth. Don\'t let it stop you from saving lives!'}</span></div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ═══ AI ASSISTANT ═══ */}
        {tab==="ai"&&(
          <div className="page" style={{display:"flex",flexDirection:"column",height:"calc(100vh - 180px)"}}>
            <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
              <div style={{width:44,height:44,borderRadius:14,background:dark?tchip:"linear-gradient(135deg,#1d1440,#3b1fa8)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <Ic d={I.sparkle} s={22} c="#fff" w={1.8}/>
              </div>
              <div>
                <div style={{fontSize:20,fontWeight:800,color:ttext,letterSpacing:-0.5}}>Health Expert</div>
                <div style={{fontSize:12,color:tsub}}>BloodConnect in-house health consultation</div>
              </div>
            </div>

            {/* Messages */}
            <div style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column",gap:12,paddingBottom:12}}>
              {aiMsgs.map(function(m,i){
                var isUser=m.role==="user";
                return (
                  <div key={i} className={isUser?"ai-msg-user":"ai-msg-bot"} style={{display:"flex",gap:8,alignItems:"flex-start",flexDirection:isUser?"row-reverse":"row"}}>
                    {!isUser&&<div style={{width:32,height:32,borderRadius:10,background:dark?tchip:"linear-gradient(135deg,#1d1440,#3b1fa8)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2}}><Ic d={I.sparkle} s={15} c={dark?tsub:"#fff"} w={2}/></div>}
                    <div style={{maxWidth:"80%",background:isUser?"linear-gradient(135deg,"+red+",#ff4500)":tcard,borderRadius:isUser?"18px 18px 4px 18px":"18px 18px 18px 4px",padding:"11px 14px",boxShadow:dark?"none":"0 2px 12px rgba(0,0,0,0.08)",border:isUser?"none":"1px solid "+tbdr}}>
                      <div style={{fontSize:13,color:isUser?"#fff":ttext,lineHeight:1.65,fontWeight:400,whiteSpace:"pre-wrap"}}>{m.content}</div>
                    </div>
                  </div>
                );
              })}
              {aiLoading&&(
                <div className="ai-msg-bot" style={{display:"flex",gap:8,alignItems:"flex-start"}}>
                  <div style={{width:32,height:32,borderRadius:10,background:dark?tchip:"linear-gradient(135deg,#1d1440,#3b1fa8)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    <Ic d={I.sparkle} s={15} c="#fff" w={2}/>
                  </div>
                  <div style={{background:tcard,borderRadius:"18px 18px 18px 4px",padding:"14px 16px",border:"1px solid "+tbdr,display:"flex",gap:5,alignItems:"center"}}>
                    {[0,1,2].map(function(i){return <div key={i} style={{width:7,height:7,borderRadius:"50%",background:tsub,opacity:0.6}}/>;})}
                  </div>
                </div>
              )}
              <div ref={chatEndRef}/>
            </div>

            {/* Quick prompts */}
            {aiMsgs.length<2&&(
              <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
                {["Am I eligible to donate?","What should I eat before donating?","What's my blood type compatible with?","How often can I donate?"].map(function(q){
                  return <button key={q} onClick={function(){setAiInput(q);}} className="btn" style={{background:tchip,border:"1px solid "+tbdr,borderRadius:99,padding:"6px 12px",fontSize:11,color:tsub,fontWeight:500,fontFamily:"'Geist',sans-serif"}}>{q}</button>;
                })}
              </div>
            )}

            {/* Input */}
            <div style={{display:"flex",gap:8,background:tcard,borderRadius:16,border:"1.5px solid "+tbdr,padding:"8px 8px 8px 14px",boxShadow:dark?"none":"0 4px 20px rgba(0,0,0,0.08)"}}>
              <input
                value={aiInput}
                onChange={function(e){setAiInput(e.target.value);}}
                onKeyDown={function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendAI();}}}
                placeholder="Ask anything about blood donation..."
                style={{flex:1,border:"none",background:"transparent",fontSize:13,color:tinpTxt,fontFamily:"'Geist',sans-serif",outline:"none"}}
              />
              <button onClick={sendAI} className="btn" disabled={aiLoading||!aiInput.trim()} style={{width:38,height:38,borderRadius:11,background:aiInput.trim()?"linear-gradient(135deg,"+red+",#ff4500)":tbdr,border:"none",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,cursor:aiInput.trim()?"pointer":"default"}}>
                <Ic d={I.send} s={15} c="#fff" w={2}/>
              </button>
            </div>
          </div>
        )}

        {/* ═══ PROFILE ═══ */}
        {tab==="profile"&&(
          <div className="page">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
              <SectionHead title="My Profile" sub={profileFilled?"Your donor information":undefined} tc={ttext} sc={tsub}/>
              {profileFilled&&!editMode&&<button onClick={function(){setEdit(true);setEditP(profile);}} className="btn" style={{background:"transparent",border:"1.5px solid "+tbdr,borderRadius:12,padding:"7px 14px",fontSize:12,fontWeight:600,color:ttext,display:"flex",alignItems:"center",gap:5,fontFamily:"'Geist',sans-serif"}}><Ic d={I.edit} s={13} c={ttext} w={2}/> Edit</button>}
              {(editMode||creating)&&<button onClick={function(){setEdit(false);setCreating(false);}} className="btn" style={{background:"transparent",border:"1.5px solid "+tbdr,borderRadius:12,padding:"7px 14px",fontSize:12,fontWeight:600,color:tsub,fontFamily:"'Geist',sans-serif"}}>Cancel</button>}
            </div>

            {!profileFilled&&!creating&&(
              <div style={{textAlign:"center",padding:"40px 20px"}}>
                <div style={{width:80,height:80,borderRadius:"50%",background:dark?"#1f1f1f":"#ede8f5",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}><Ic d={I.profile} s={36} c={tsub} w={1.5}/></div>
                <div style={{fontSize:18,fontWeight:700,color:ttext,marginBottom:6}}>No profile yet</div>
                <div style={{fontSize:13,color:tsub,marginBottom:20}}>Set up your donor profile to track donations and get personalized info.</div>
                <Btn onClick={function(){setCreating(true);setEditP(DEFAULT_PROFILE);}} style={{maxWidth:240,margin:"0 auto"}}><Ic d={I.plus} s={16} c="#fff" w={2}/> Create Profile</Btn>
              </div>
            )}

            {(editMode||creating)&&(
              <Card bg={tcard} bd={tbdr}>
                <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:14,display:"flex",alignItems:"center",gap:7}}><Ic d={I.edit} s={15} c={red} w={2}/> {creating?"Create Profile":"Edit Profile"}</div>
                <div style={{marginBottom:14,textAlign:"center"}}>
                  <div style={{position:"relative",display:"inline-block"}}>
                    {editP.pfp?<img src={editP.pfp} alt="pfp" style={{width:72,height:72,borderRadius:"50%",objectFit:"cover",border:"3px solid "+red,boxShadow:dark?"none":"0 4px 16px "+red+"33"}}/>
                    :<div style={{width:72,height:72,borderRadius:"50%",background:dark?"#1f1f1f":"#ede8f5",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto",border:"2px dashed "+tbdr}}><Ic d={I.profile} s={30} c={tsub} w={1.5}/></div>}
                    <label style={{position:"absolute",bottom:0,right:0,background:red,borderRadius:"50%",width:24,height:24,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",boxShadow:"0 2px 8px rgba(0,0,0,0.2)"}}>
                      <Ic d={I.camera} s={12} c="#fff" w={2}/>
                      <input type="file" accept="image/*" style={{display:"none"}} onChange={function(e){
                        var file=e.target.files && e.target.files[0];
                        if(!file) return;
                        var reader=new FileReader();
                        reader.onloadend=function(){
                          setEditP(function(p){return Object.assign({},p,{pfp:reader.result});});
                        };
                        reader.readAsDataURL(file);
                      }}/>
                    </label>
                  </div>
                  <div style={{fontSize:11,color:tsub,marginTop:8}}>Tap camera to upload photo</div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                  {[{lbl:"Full Name",k:"name",p:"Your name",full:true},{lbl:"Phone",k:"phone",p:"Phone number"},{lbl:"City",k:"city",p:"Your city"},{lbl:"Age",k:"age",p:"Age"},{lbl:"Weight (kg)",k:"weight",p:"Weight"},{lbl:"Gender",k:"gender",p:"Gender"}].map(function(f){
                    return <div key={f.k} style={f.full?{gridColumn:"1/-1"}:{}}><Label tc={tsub}>{f.lbl.toUpperCase()}</Label><Input placeholder={f.p} value={editP[f.k]||""} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setEditP(function(p){var n=Object.assign({},p);n[f.k]=v;return n;});}}/></div>;
                  })}
                  <div style={{gridColumn:"1/-1"}}><Label tc={tsub}>BLOOD TYPE</Label><Select value={editP.blood} bc={tbdr} bg={tinp} tc={tinpTxt} onChange={function(e){var v=e.target.value;setEditP(function(p){return Object.assign({},p,{blood:v});});}}>
                    {BTS.map(function(bt){return <option key={bt}>{bt}</option>;})}
                  </Select></div>
                </div>
                <Btn onClick={function(){
                  if(!editP.name){toast$("Name is required","err");return;}
                  fetch(API_BASE+"/user",{method:"POST",headers:{"Content-Type":"application/json"},
                    body:JSON.stringify({name:editP.name,blood_type:editP.blood,phone:editP.phone,
                      city:editP.city,age:editP.age,gender:editP.gender,weight:editP.weight,pfp_url:editP.pfp||""})})
                    .then(function(r){return r.json();})
                    .then(function(){
                      setProfile(Object.assign({},editP));setEdit(false);setCreating(false);
                      toast$("Profile saved!");
                    })
                    .catch(function(err){
                      console.log("saveProfile error:",err);
                      setProfile(Object.assign({},editP));setEdit(false);setCreating(false);
                      toast$("Profile saved locally.");
                    });
                }}><Ic d={I.check} s={15} c="#fff" w={2.5}/> Save Profile</Btn>
              </Card>
            )}

            {profileFilled&&!editMode&&(
              <React.Fragment>
                {/* Badge */}
                {getBadge(profile.donations||0)&&(function(){
                  var b=getBadge(profile.donations||0);
                  return (
                    <div style={{background:dark?tcard:"linear-gradient(135deg,"+b.color+"22,"+b.color+"0a)",border:"1px solid "+(dark?tbdr:b.color+"44"),borderRadius:18,padding:"14px 18px",marginBottom:12,display:"flex",alignItems:"center",gap:14}}>
                      <div style={{fontSize:36}}>{b.icon}</div>
                      <div>
                        <div style={{fontSize:11,letterSpacing:1.5,color:b.color,fontWeight:700,marginBottom:2}}>{b.tier.toUpperCase()} DONOR</div>
                        <div style={{fontSize:15,fontWeight:800,color:ttext}}>{profile.donations} Donation{profile.donations!==1?"s":""} completed</div>
                        <div style={{fontSize:11,color:tsub,marginTop:2}}>
                          {b.tier==="Platinum"?"You're a legend! 💎":b.tier==="Gold"?"Almost Platinum — "+((10-(profile.donations||0)))+" more to go!":b.tier==="Silver"?"Keep it up! "+((5-(profile.donations||0)))+" more for Gold.":"2 more donations for Silver badge!"}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Profile hero */}
                <div style={{background:dark?"#141414":"linear-gradient(135deg,"+red+",#ff4500)",border:dark?"1px solid "+tbdr:"none",borderRadius:22,padding:"22px 20px",marginBottom:12,boxShadow:"none",position:"relative",overflow:"hidden"}}>
                  <div style={{position:"absolute",right:-30,top:-30,width:120,height:120,borderRadius:"50%",background:"rgba(255,255,255,0.07)"}}/>
                  <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:14}}>
                    <Avatar name={profile.name} size={60} color={red} pfp={profile.pfp}/>
                    <div>
                      <div style={{fontSize:20,fontWeight:800,color:"#fff",letterSpacing:-0.5}}>{profile.name}</div>
                      <div style={{fontSize:12,color:"rgba(255,255,255,0.7)",marginTop:2}}>Donor · Joined {profile.joined}</div>
                    </div>
                    <BloodBadge type={profile.blood} lg/>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
                    {[["Donations",profile.donations||0],["City",profile.city||"—"],["Age",profile.age||"—"]].map(function(row){
                      return <div key={row[0]} style={{background:"rgba(255,255,255,0.14)",borderRadius:12,padding:"10px",textAlign:"center"}}><div style={{fontFamily:"'Geist Mono',monospace",fontSize:18,fontWeight:600,color:"#fff"}}>{row[1]}</div><div style={{fontSize:9,color:"rgba(255,255,255,0.6)",marginTop:2,letterSpacing:1.2}}>{row[0].toUpperCase()}</div></div>;
                    })}
                  </div>
                </div>

                {/* Info grid */}
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
                  {[{label:"Phone",value:profile.phone||"—",icon:I.phone},{label:"Weight",value:profile.weight?(profile.weight+" kg"):"—",icon:I.info},{label:"Gender",value:profile.gender||"—",icon:I.profile},{label:"Blood",value:profile.blood,icon:I.drop}].map(function(f){
                    return <div key={f.label} style={{background:tcard,borderRadius:14,padding:"12px 14px",border:"1px solid "+tbdr}}><div style={{display:"flex",alignItems:"center",gap:7,marginBottom:5}}><Ic d={f.icon} s={13} c={tsub} w={1.8}/><span style={{fontSize:9,letterSpacing:1.5,color:tsub,fontWeight:600}}>{f.label.toUpperCase()}</span></div><div style={{fontSize:14,fontWeight:700,color:ttext,fontFamily:f.label==="Blood"?"'Geist Mono',monospace":undefined}}>{f.value}</div></div>;
                  })}
                </div>

                {/* Quick actions */}
                <Card bg={tcard} bd={tbdr}>
                  <div style={{fontWeight:700,fontSize:14,color:ttext,marginBottom:12}}>Quick Actions</div>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {[{label:"Log a Donation",        icon:I.history,id:"history", col:"#7c3aed"},
                      {label:"Book a Donation Slot",  icon:I.ticket, id:"camps",   col:"#3b82f6"},
                      {label:"BloodConnect Health Expert",      icon:I.sparkle,id:"ai",      col:"#3b1fa8"},
                      {label:"Post SOS Request",      icon:I.sos,    id:"sos",     col:red}].map(function(a){
                      return <button key={a.id} onClick={function(){go(a.id);}} className="btn" style={{width:"100%",background:tchip,border:"1px solid "+tbdr,borderRadius:14,padding:"12px 14px",display:"flex",alignItems:"center",gap:12,cursor:"pointer",textAlign:"left",fontFamily:"'Geist',sans-serif"}}>
                        <div style={{width:34,height:34,borderRadius:10,background:a.col+"12",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Ic d={a.icon} s={17} c={a.col} w={1.8}/></div>
                        <span style={{fontSize:13,fontWeight:600,color:ttext,flex:1}}>{a.label}</span>
                        <Ic d={I.arrow} s={15} c={tmuted} w={2}/>
                      </button>;
                    })}
                  </div>
                </Card>

                <Btn outline onClick={function(){setProfile(DEFAULT_PROFILE);setAuthPhone(null);setShowLogin(true);setLoginPhone("");setEdit(false);setHistory([]);try{localStorage.removeItem("bc_phone");}catch(e){}toast$("Signed out.");go("home");}} style={{color:"#9ca3af",borderColor:"#ddd",marginTop:4}}>
                  <Ic d={I.logout} s={15} c="#9ca3af" w={2}/> Sign Out
                </Btn>
              </React.Fragment>
            )}
          </div>
        )}

      </main>

      <BottomNav tab={tab} go={go} tnav={tnav} tbdr={tbdr} dark={dark}/>
    </div>
  );
}
