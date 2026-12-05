import { registerRootComponent } from "expo";
// The background location task must be defined before anything else runs (iOS may start the
// app in the background just to deliver locations).
import "./src/location";
import App from "./src/App";

registerRootComponent(App);
