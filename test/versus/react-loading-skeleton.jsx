import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { loading } from "./drawn.jsx";

export const Loading = loading({
  Line: ({ w }) => <Skeleton width={w} />,
  Face: () => <Skeleton circle width={40} height={40} />,
  Box: ({ w, h }) => <Skeleton width={w} height={h} />,
});
