import type { ShootyApi } from "../../shared/types";

declare global {
  interface Window {
    shooty: ShootyApi;
  }
}
