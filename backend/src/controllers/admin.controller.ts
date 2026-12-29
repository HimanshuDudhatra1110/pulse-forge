import type { Request, Response } from "express";
import { sendTemplateTest, sendTestEmail } from "../services/admin.service.js";
import {
  createRuleTemplate,
  getEvents,
  getTemplate,
  getTemplates,
  previewTemplate,
  removeTemplate,
  resetTemplate,
  saveTemplate,
} from "../services/emailTemplate.service.js";
import { mailSettings } from "../services/mail.service.js";
import { getAuth } from "../utils/request.js";
import { pageSchema } from "../validators/page.validator.js";

type TemplateRequest = Request<{ templatePid: string }>;

export const listTemplatesController = async (req: Request, res: Response) => {
  const page = pageSchema.parse(req.query);
  res.json({ ...(await getTemplates(page)), ...getEvents() });
};

export const createTemplateController = async (req: Request, res: Response) => {
  const { event, rule, name } = req.body;
  res.status(201).json({ template: await createRuleTemplate(event, rule, name) });
};

export const getTemplateController = async (req: TemplateRequest, res: Response) => {
  res.json({ template: await getTemplate(req.params.templatePid) });
};

export const saveTemplateController = async (req: TemplateRequest, res: Response) => {
  res.json({ template: await saveTemplate(req.params.templatePid, req.body) });
};

export const resetTemplateController = async (req: TemplateRequest, res: Response) => {
  res.json({ template: await resetTemplate(req.params.templatePid) });
};

export const deleteTemplateController = async (req: TemplateRequest, res: Response) => {
  await removeTemplate(req.params.templatePid);
  res.json({ message: "Template deleted" });
};

export const previewTemplateController = async (req: Request, res: Response) => {
  res.json(await previewTemplate(req.body));
};

export const testTemplateController = async (req: Request, res: Response) => {
  res.json(await sendTemplateTest(getAuth(req).userPid, req.body));
};

export const mailSettingsController = (_req: Request, res: Response) => {
  res.json({ settings: mailSettings() });
};

export const testEmailController = async (req: Request, res: Response) => {
  res.json(await sendTestEmail(getAuth(req).userPid));
};
