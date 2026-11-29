const { createId } = require('@paralleldrive/cuid2');
const { getToken } = require('../utils/session');
const { resolveSession } = require('../services/ApiService/session.service');
function visitorCookieOptions(req) {
  // Host-only: works on the API domain, localhost and preview hosts alike.
  // trust proxy is configured in app.js, so HTTPS is detected behind the proxy.
  const secure = req.secure === true;
  return {httpOnly:true,secure,sameSite:secure?'none':'lax',signed:true,path:'/',maxAge:365*86400000};
}
async function sessionMiddleware(req,res,next){
 try {
  const supplied=req.signedCookies?.anonymousId;
  const valid=typeof supplied==='string' && /^Annm_[a-z0-9]{10,64}$/.test(supplied);
  req.anonymousId=valid?supplied:`Annm_${createId()}`;
  req.exist=valid;
  if(!valid)res.cookie('anonymousId',req.anonymousId,visitorCookieOptions(req));
  req.userId=null;req.role='visiteur';req.inscrit=false;
  const token=getToken(req);
  if(token){
   try{const identity=await resolveSession({accessToken:token});if(identity){req.userId=identity.user.id;req.role=identity.role;req.user=identity.user;req.inscrit=true;}}
   catch(error){console.error('Analytics identity:',error.message);}
  }
  next();
 }catch(error){next(error);}
}
module.exports={sessionMiddleware,visitorCookieOptions};
