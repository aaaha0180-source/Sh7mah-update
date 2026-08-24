const screens=[...document.querySelectorAll('.screen')];
const nav=[...document.querySelectorAll('.bottom button[data-screen]')];
const title=document.getElementById('pageTitle');
const names={today:'اليوم',progress:'تقدمي',recipes:'وصفات',settings:'الإعدادات'};
nav.forEach(b=>b.addEventListener('click',()=>{screens.forEach(s=>s.classList.toggle('active',s.id===b.dataset.screen));nav.forEach(n=>n.classList.toggle('active',n===b));title.textContent=names[b.dataset.screen]}));

let water=0;
document.getElementById('addWater').onclick=()=>{
  water=Math.min(2.5,water+.25);
  document.getElementById('waterFill').style.width=(water/2.5*100)+'%';
  document.getElementById('addWater').textContent=water.toFixed(2)+' لتر';
};

// Camera: live rear-camera preview on phones, with image-picker fallback.
const input=document.getElementById('cameraInput');
const cameraModal=document.getElementById('cameraModal');
const video=document.getElementById('cameraVideo');
const canvas=document.getElementById('cameraCanvas');
const photoModal=document.getElementById('photoModal');
const preview=document.getElementById('preview');
const analysis=document.getElementById('analysis');
const result=document.getElementById('result');
const errorBox=document.getElementById('errorBox');
let stream=null;
let currentImageData=null;
let currentFile=null;

async function openCamera(){
  cameraModal.classList.add('show');
  try{
    if(!navigator.mediaDevices?.getUserMedia) throw new Error('NO_CAMERA');
    stream=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},
      audio:false
    });
    video.srcObject=stream;
    await video.play();
  }catch(err){
    cameraModal.classList.remove('show');
    // Some browsers only allow the file/camera picker.
    input.click();
  }
}
function stopCamera(){
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
  video.srcObject=null;
}
function closeCamera(){stopCamera();cameraModal.classList.remove('show');}
function fileFromBlob(blob,name='meal.jpg'){
  return new File([blob],name,{type:blob.type||'image/jpeg'});
}
async function analyzeBlob(blob){
  currentFile=fileFromBlob(blob);
  currentImageData=await blobToDataUrl(blob);
  preview.src=currentImageData;
  cameraModal.classList.remove('show');
  stopCamera();
  photoModal.classList.add('show');
  analysis.hidden=false;
  result.hidden=true;
  errorBox.hidden=true;
  try{
    const response=await fetch('/api/analyze',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({image:currentImageData})
    });
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||'حدث خطأ أثناء تحليل الصورة.');
    renderResult(data);
  }catch(err){
    analysis.hidden=true;
    errorBox.hidden=false;
    errorBox.textContent=err.message||'تعذر تحليل الصورة. تأكد من إعداد مفتاح OpenAI في Vercel.';
  }
}
function blobToDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=reject;
    reader.readAsDataURL(blob);
  });
}
function renderResult(data){
  analysis.hidden=true;
  errorBox.hidden=true;
  result.hidden=false;
  document.getElementById('resultName').textContent=data.name||'وجبة غير محددة';
  document.getElementById('resultCalories').textContent=Math.round(Number(data.calories)||0).toLocaleString('ar');
  document.getElementById('resultProtein').textContent=`بروتين ${Number(data.protein_g||0).toFixed(1).replace('.0','')}غ`;
  document.getElementById('resultCarbs').textContent=`كارب ${Number(data.carbs_g||0).toFixed(1).replace('.0','')}غ`;
  document.getElementById('resultFat').textContent=`دهون ${Number(data.fat_g||0).toFixed(1).replace('.0','')}غ`;
  const foods=document.getElementById('resultFoods');
  foods.innerHTML='';
  (Array.isArray(data.items)?data.items:[]).forEach(item=>{
    const row=document.createElement('div');
    const label=document.createElement('span');
    label.textContent=`${item.emoji||'🍽️'} ${item.name||'مكوّن'}`;
    const kcal=document.createElement('b');
    kcal.textContent=`${Math.round(Number(item.calories)||0)} سعرة`;
    row.append(label,kcal);foods.appendChild(row);
  });
}
document.getElementById('cameraBtn').onclick=openCamera;
document.getElementById('closeCamera').onclick=closeCamera;
document.getElementById('pickPhoto').onclick=()=>{closeCamera();input.click();};
document.getElementById('takePhoto').onclick=async()=>{
  if(!video.videoWidth){return;}
  const max=1280, scale=Math.min(1,max/video.videoWidth);
  canvas.width=Math.round(video.videoWidth*scale);
  canvas.height=Math.round(video.videoHeight*scale);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  canvas.toBlob(blob=>{if(blob) analyzeBlob(blob);},'image/jpeg',0.88);
};
input.onchange=async e=>{
  const f=e.target.files?.[0];if(!f)return;
  await analyzeBlob(f);
  input.value='';
};
document.getElementById('closeModal').onclick=()=>photoModal.classList.remove('show');
cameraModal.addEventListener('click',e=>{if(e.target===cameraModal)closeCamera();});
photoModal.addEventListener('click',e=>{if(e.target===photoModal)photoModal.classList.remove('show');});
document.getElementById('addMeal').onclick=()=>{
  const kcal=Number((document.getElementById('resultCalories').textContent||'0').replace(/[^\d.]/g,''))||0;
  const totalEl=document.getElementById('totalCalories');
  const remainingEl=document.getElementById('remaining');
  const current=Number((totalEl.textContent||'0').replace(/[^\d]/g,''))||0;
  totalEl.textContent=`${(current+kcal).toLocaleString('ar')} سعرة`;
  remainingEl.textContent=Math.max(0,1719-kcal).toLocaleString('ar');
  photoModal.classList.remove('show');
  alert('تمت إضافة الوجبة إلى اليوم ✓');
};
document.getElementById('firstRecipe').onclick=()=>alert('أضف رابط وصفة من تيك توك أو إنستغرام في النسخة الكاملة ✨');
document.getElementById('recipeAdd').onclick=()=>alert('هنا سنضيف وصفة جديدة ✨');
