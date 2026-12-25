import { Skeleton, configureBoneyard } from "boneyard-js/react";
import "bones";

// Its documentation asks for "viewport" where the region is narrower than the window, as here.
// Its own grey, #f0f0f0, cannot be seen on this page's ground, so it gets one that can.
configureBoneyard({ select: "viewport", color: "#dfe1e5" });
export const Loading = ({ page, loading, children }) => <Skeleton name={page} loading={loading}>{children}</Skeleton>;
