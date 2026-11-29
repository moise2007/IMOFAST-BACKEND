const {z}=require('zod');
const {dateOf}=require('./analytics');
const statuses=['en_attente','en_cours','traite','rejete'];
const reviewSchema=z.object({statut:z.enum(statuses),note:z.string().trim().max(4000),version:z.number().int().nonnegative(),idCible:z.string().max(150),typeCible:z.string().max(40)}).strict();
const moderationSchema=z.object({action:z.enum(['suspend','deleteComment']),idCible:z.string().max(150),typeCible:z.string().max(40)}).strict();
function reportView(data,id){return {id,idPublic:data.idPublic || id,idAuteur:data.idAuteur || '',idCible:data.idCible || '',typeCible:data.typeCible || '',raison:data.raison || 'autre',description:data.description || '',statut:data.statut || 'en_attente',createdAt:dateOf(data.createdAt)?.toISOString() || null,updatedAt:dateOf(data.updatedAt)?.toISOString() || null};}
function reportStats(rows){return Object.fromEntries(statuses.map(s=>[s,rows.filter(r=>r.statut===s).length]));}
function sameTarget(report,input){return report.idCible===input.idCible && report.typeCible===input.typeCible;}
module.exports={reviewSchema,moderationSchema,reportView,reportStats,sameTarget};
