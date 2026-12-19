import type { Request, RequestHandler } from "express";
import { AppError } from "../errors/app-error.js";
import { DeviceService } from "../services/device.service.js";
import { sendData } from "../views/api-response.js";

function userId(request: Request): string {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Se requiere autenticación.");
  }
  return request.auth.userId.toString();
}

export function createDeviceController(service = new DeviceService()) {
  const register: RequestHandler = async (request, response) => {
    await service.register(userId(request), request.body);
    return sendData(response, 201, { registered: true });
  };

  const remove: RequestHandler = async (request, response) => {
    const deviceId = request.params.deviceId;
    if (typeof deviceId !== "string" || !deviceId || deviceId.length > 128) {
      throw new AppError(400, "INVALID_DEVICE_ID", "El identificador del dispositivo no es válido.");
    }
    await service.remove(userId(request), deviceId);
    return sendData(response, 200, { removed: true });
  };

  return { register, remove };
}
