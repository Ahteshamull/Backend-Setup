import express from 'express';
const router = express.Router();
const baseurl = process.env.BASE_URL;
import api from './api/index.js';
http: router.use(baseurl, api);
router.use(baseurl, (req, res) => {
  return res.status(404).send({ error: "NO Api Found On This Route" });
});
export default router;