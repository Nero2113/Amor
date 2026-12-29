import { beforeEach, describe, expect, test, vi } from "vitest";
import { canScanWithCamera, qrReader } from "@/lib/tickets/qr-reader";

const jsQR = vi.fn();
vi.mock("jsqr", () => ({ default: jsQR }));

const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
const camera = { mediaDevices: { getUserMedia: () => {} } };

beforeEach(() => {
  jsQR.mockReset();
  vi.restoreAllMocks();
});

describe("canScanWithCamera", () => {
  test("any browser with a camera, with or without its own QR reader", () => {
    expect(canScanWithCamera(camera as unknown as Navigator)).toBe(true);
    expect(canScanWithCamera({} as Navigator)).toBe(false);
  });
});

describe("qrReader", () => {
  test("uses the browser's own QR reader where there is one", async () => {
    const detect = vi.fn(async () => [{ rawValue: "native-code" }]);
    class Detector {
      detect = detect;
    }
    const read = await qrReader({ BarcodeDetector: Detector } as unknown as Window);
    expect(await read(video)).toBe("native-code");
    expect(jsQR).not.toHaveBeenCalled();
  });

  test("otherwise reads frames with jsQR, scaled down", async () => {
    const drawImage = vi.fn();
    const getImageData = vi.fn((_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(4),
      width,
      height,
    }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
      getImageData,
    } as unknown as CanvasRenderingContext2D);
    const read = await qrReader({} as Window);
    jsQR.mockReturnValueOnce({ data: "js-code" }).mockReturnValueOnce(null);
    expect(await read(video)).toBe("js-code");
    expect(jsQR).toHaveBeenCalledWith(expect.anything(), 640, 360);
    expect(await read(video)).toBeNull();
  });

  test("waits for the first frame", async () => {
    const read = await qrReader({} as Window);
    expect(await read({ videoWidth: 0, videoHeight: 0 } as HTMLVideoElement)).toBeNull();
    expect(jsQR).not.toHaveBeenCalled();
  });
});
