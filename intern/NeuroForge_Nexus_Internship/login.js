// Demo auth with localStorage. In production Keycloak/Spring Security handles login (see schema.sql users table).
const $=id=>document.getElementById(id);
const ROLES=['Admin','Project Manager','Developer','Tester','DevOps Engineer'];
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const demoEmail=r=>r.toLowerCase().replace(/ /g,'')+'@nexus.com';
async function users(){
  let u=JSON.parse(localStorage.getItem('nx_users')||'null');
  if(!u){const h=await sha('Nexus@123');u=ROLES.map(r=>({name:r+' Demo',email:demoEmail(r),hash:h,role:r}));localStorage.setItem('nx_users',JSON.stringify(u));}
  return u;
}
let mode='in';
function setMode(m){mode=m;$('tIn').className=m=='in'?'on':'';$('tUp').className=m=='up'?'on':'';
  $('nameWrap').hidden=$('roleWrap').hidden=m=='in';$('go').textContent=m=='in'?'Sign in':'Create account';
  $('ttl').textContent=m=='in'?'Welcome back':'Create your account';$('err').textContent='';}
$('tIn').onclick=()=>setMode('in');$('tUp').onclick=()=>setMode('up');
$('show').onclick=()=>{const p=$('pass');p.type=p.type=='password'?'text':'password';$('show').textContent=p.type=='password'?'Show':'Hide';};
$('chips').innerHTML=ROLES.map(r=>`<button class="chip" data-r="${r}">${r}</button>`).join('');
$('chips').onclick=e=>{const r=e.target.dataset.r;if(r){setMode('in');$('email').value=demoEmail(r);$('pass').value='Nexus@123';}};
$('go').onclick=async()=>{
  const email=$('email').value.trim().toLowerCase(),pass=$('pass').value,list=await users();
  if(!/^\S+@\S+\.\S+$/.test(email))return $('err').textContent='Enter a valid email address.';
  if(pass.length<6)return $('err').textContent='Password must be at least 6 characters.';
  const hash=await sha(pass);let user;
  if(mode=='up'){
    if(!$('name').value.trim())return $('err').textContent='Enter your name.';
    if(list.some(u=>u.email==email))return $('err').textContent='This email is already registered.';
    user={name:$('name').value.trim(),email,hash,role:$('role').value};
    list.push(user);localStorage.setItem('nx_users',JSON.stringify(list));
  }else{
    user=list.find(u=>u.email==email&&u.hash==hash);
    if(!user)return $('err').textContent='Invalid email or password.';
  }
  enter(user);
};
function enter(u){(($('keep').checked)?localStorage:sessionStorage).setItem('nx_session',JSON.stringify({name:u.name,email:u.email,role:u.role}));location.href='app.html';}
if(localStorage.getItem('nx_session')||sessionStorage.getItem('nx_session'))location.href='app.html';
users();
