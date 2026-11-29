const {z}=require('zod');
const text=(max=120)=>z.string().trim().max(max).nullable().optional();
const schema=z.object({
 page:z.object({path:z.string().min(1).max(2048).refine(path=>path.startsWith('/')&&!path.startsWith('//'),'Chemin invalide')}),
 browser:z.object({name:text()}).optional(), operatingSystem:z.object({name:text()}).optional(),
 device:z.object({type:text(40),vendor:text(),model:text()}).optional(),
 language:z.object({primary:text(40),preferences:z.array(z.string().max(40)).max(30).nullable().optional()}).optional(),
 screen:z.object({width:z.number().nonnegative(),height:z.number().nonnegative(),pixelRatio:z.number().nonnegative()}).optional(),
 userAgent:text(1024),theme:text(40),annonceId:text(100),
 acquisition:z.object({source:text(),medium:text(),campaign:text(),content:text(),term:text()}).optional(),
});
function validateAnalytics(req,res,next){const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,msg:'Données de visite invalides'});req.body=parsed.data;next();}
module.exports={schema,validateAnalytics};
