import { dejabone } from "../../dist/index.js";

dejabone();
export const Loading = ({ loading, children }) => (loading ? <div className="bone" /> : children);
