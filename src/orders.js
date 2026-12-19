// Optional entry point for a separate, authenticated server. Intentionally not
// imported by the public worker, command line client, plugins or demo deployment.
import {server} from "./worker.js";
import {orderAdapter} from "./order-adapter.js";

export default orderAdapter(server);
