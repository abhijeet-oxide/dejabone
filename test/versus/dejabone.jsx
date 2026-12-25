import { dejabone } from "../../dist/index.js";

dejabone(window.dejabone);
export const Loading = ({ loading, children }) => (loading ? <div className="bone" /> : children);
