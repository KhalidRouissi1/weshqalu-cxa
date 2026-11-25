import CXAApp from "../components/cxa/App";
import { getAppBootstrap } from "../lib/cxa/bootstrap";
export default async function Page() {
  return <CXAApp bootstrap={await getAppBootstrap()} />;
}
