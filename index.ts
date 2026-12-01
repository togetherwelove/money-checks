import { registerRootComponent } from "expo";

import App from "./src/App";

import { installWebNativeAlerts } from "./src/lib/webNativeAlerts";

installWebNativeAlerts();
registerRootComponent(App);
