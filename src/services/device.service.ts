import { registerFcmDevice, removeFcmDevice } from "../repositories/user.repository.js";

export interface FcmDeviceInput {
  deviceId: string;
  registrationToken: string;
  platform: "android" | "ios" | "web";
}

export class DeviceService {
  register(userId: string, device: FcmDeviceInput) {
    return registerFcmDevice(userId, device);
  }

  remove(userId: string, deviceId: string) {
    return removeFcmDevice(userId, deviceId);
  }
}
