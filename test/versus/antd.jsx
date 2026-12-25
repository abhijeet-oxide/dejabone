import { Skeleton } from "antd";
import { loading } from "./drawn.jsx";

// Its paragraphs bring their own heights. Its node takes the size it is given, so each text keeps its place.
const Box = ({ w = "100%", h }) => <Skeleton.Node active styles={{ root: { display: "block", flex: "none", width: w }, content: { display: "block", width: "100%", minWidth: 0, height: h } }} />;
export const Loading = loading({
  Line: ({ w }) => <span style={{ display: "flex", alignItems: "center", height: "1.45em" }}><Box w={w} h="0.75em" /></span>,
  Face: () => <Skeleton.Avatar active size={40} styles={{ root: { flex: "none", width: 40 } }} />,
  Box,
});
