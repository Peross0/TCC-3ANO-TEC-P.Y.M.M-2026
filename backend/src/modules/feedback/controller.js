import * as service from './service.js';

export async function create(req, res) {
  res.status(201).json(await service.createFeedback(req.user, req.validated.body));
}
export async function listOwn(req, res) {
  res.json(await service.listOwn(req.user.id));
}
export async function getOwn(req, res) {
  res.json(await service.getOwn(req.user.id, req.validated.params.id));
}
export async function listAdmin(req, res) {
  res.json(await service.listAdmin(req.validated.query));
}
export async function getAdmin(req, res) {
  res.json(await service.getAdmin(req.validated.params.id));
}
export async function updateStatus(req, res) {
  res.json(await service.updateStatus(req.validated.params.id, req.validated.body.status));
}
export async function respond(req, res) {
  res.json(await service.respond(req.user.id, req.validated.params.id, req.validated.body));
}
export async function retryNotifications(req, res) {
  res.json(await service.retryNotifications());
}
