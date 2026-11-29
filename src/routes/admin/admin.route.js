const express = require("express")
const { routerAuthAdmin } = require("./auth.route")
const { routerProfilAdmin } = require("./profil.route")
const { routerSignalementAdmin } = require("./signalement.route")
const { authAdmin } = require("../../middlewares/auth")
const { routerBienAdmin } = require("./bien.route")
const { routerStatistiquesAdmin } = require("./statistiques.route")
const ctrl = require("../../controllers/admin/adminDashbord.controller");
 

//creation du router
const routerAdmin = express.Router()

routerAdmin.use("/auth",routerAuthAdmin)
routerAdmin.use("/bien",routerBienAdmin)
routerAdmin.use("/signalement",routerSignalementAdmin)
routerAdmin.use("/profil",routerProfilAdmin)
routerAdmin.use("/statistique",routerStatistiquesAdmin)


routerAdmin.use(authAdmin);
const supportChat = require("../../controllers/admin/support.controller");
routerAdmin.get("/support", supportChat.list);
routerAdmin.delete("/support/:id/messages/:messageId", supportChat.removeMessage);
routerAdmin.get("/support/:id/messages", supportChat.read);
routerAdmin.post("/support/:id/messages", supportChat.send);
const reports = require("../../controllers/admin/reports.controller");
routerAdmin.get("/reports", reports.list);
routerAdmin.get("/reports/:id", reports.detail);
routerAdmin.patch("/reports/:id", reports.review);
routerAdmin.post("/reports/:id/moderation", reports.moderate);
const alerts = require("../../controllers/admin/alerts.controller");
routerAdmin.get("/alerts", alerts.list);
routerAdmin.patch("/alerts/:id", alerts.mutate);
routerAdmin.delete("/alerts/:id", alerts.mutate);
const listings = require("../../controllers/admin/listings.controller");
routerAdmin.get("/listings", listings.list);
routerAdmin.patch("/listings/:id", listings.action);
routerAdmin.delete("/listings/:id", listings.remove);
const campaigns = require("../../controllers/admin/campaigns.controller");
routerAdmin.get("/campaigns", campaigns.list);
routerAdmin.post("/campaigns/costs", campaigns.addCost);
routerAdmin.delete("/campaigns/costs/:id", campaigns.deleteCost);
const usersController = require("../../controllers/admin/users.controller");
routerAdmin.get("/users", usersController.list);
routerAdmin.post("/users/:group", usersController.save);
routerAdmin.put("/users/:group/:id", usersController.save);
routerAdmin.patch("/users/:group/:id", usersController.action);
 
routerAdmin.get("/dashboard", ctrl.dashboard);
routerAdmin.get("/analytics", require("../../controllers/admin/analytics.controller").analytics);
// routerAdmin.get("/inscriptions", ctrl.inscriptions);
 
// routerAdmin.get("/", ctrl.lister);
// routerAdmin.post("/", ctrl.creer);
 
// routerAdmin.get("/:id", ctrl.obtenir);
// routerAdmin.put("/:id", ctrl.modifier);
// routerAdmin.patch("/:id/status", ctrl.changerStatut);
// routerAdmin.patch("/:id/verify", ctrl.verifier);
// routerAdmin.delete("/:id", ctrl.supprimer);

module.exports = {routerAdmin}