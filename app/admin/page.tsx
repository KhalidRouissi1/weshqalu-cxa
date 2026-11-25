import CXAApp from "../../components/cxa/App";
import { getAppBootstrap } from "../../lib/cxa/bootstrap";
export default async function AdminPage() {
  return <CXAApp adminEntry bootstrap={await getAppBootstrap()} />;
}
