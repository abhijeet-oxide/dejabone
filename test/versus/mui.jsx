import Skeleton from "@mui/material/Skeleton";
import { loading } from "./drawn.jsx";

export const Loading = loading({
  Line: ({ w }) => <Skeleton width={w} />,
  Face: () => <Skeleton variant="circular" width={40} height={40} />,
  Box: ({ w, h }) => <Skeleton variant="rounded" width={w} height={h} />,
});
