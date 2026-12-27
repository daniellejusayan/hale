import { Router } from "express";
import { z } from "zod";
import { validate, idParams, zText } from "../middleware/validate.js";
import * as notifications from "../controllers/notifications.controller.js";

const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).optional() });
// The browser may only add reminder notifications (achievements come from the server).
const createBody = z
  .object({
    type: z.literal("reminder"),
    title: zText(120).min(1),
    body: zText(500).optional(),
    link: z.string().max(200).regex(/^\/[a-z0-9/?=&#-]*$/i, "Links must be app paths").optional(),
  })
  .strict();

const router = Router();
router.get("/", validate({ query: listQuery }), notifications.list);
router.post("/", validate({ body: createBody }), notifications.create);
router.post("/read-all", notifications.markAllRead);
router.delete("/read", notifications.clearRead);
router.patch("/:id/read", validate({ params: idParams }), notifications.markRead);
router.delete("/:id", validate({ params: idParams }), notifications.remove);

export default router;
