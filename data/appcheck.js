import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app-check.js';
export function initAppCheck(app){
  try{ initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider('6LebSFEuAAAAAEjVYEZuBFX3tnNXePKNh2tpw3Ji'),isTokenAutoRefreshEnabled:true}); }catch(e){ console.error('AppCheck',e); }
}
