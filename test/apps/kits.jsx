import { Avatar, Card, CardContent, Chip, Skeleton as MuiSkeleton, Stack, Typography } from "@mui/material";
import { Card as AntCard, Skeleton as AntSkeleton, Tag } from "antd";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Skeleton from "react-loading-skeleton";

const kit = window.__app;
const use = () => {
  const [on, set] = useState(false);
  useEffect(() => { setTimeout(() => set(true), +(sessionStorage.w ?? 150)); }, []);
  return on;
};
const people = ["Mira Sand", "Theo Birch", "Ana Reyes"];
const Antd = () => {
  const on = use();
  return <div>{on ? people.map((p) => <AntCard key={p} title={p} style={{ marginBottom: 16 }}><p>A line about them</p><Tag color="blue">Member</Tag></AntCard>) : <><AntCard loading /><AntSkeleton active avatar /></>}</div>;
};
const Mui = () => {
  const on = use();
  return <Stack spacing={2}>{on ? people.map((p) => <Card key={p}><CardContent><Avatar>{p[0]}</Avatar><Typography variant="h6">{p}</Typography><Chip label="Member" /></CardContent></Card>) : <><MuiSkeleton variant="circular" width={40} height={40} /><MuiSkeleton height={60} /></>}</Stack>;
};
const Rls = () => <section>{use() ? people.map((p) => <p key={p}>{p} and a line about them</p>) : <Skeleton count={2} />}</section>;
createRoot(document.getElementById("root")).render(React.createElement({ antd: Antd, mui: Mui, rls: Rls }[kit]));
