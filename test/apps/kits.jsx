import { Card as ChakraCard, ChakraProvider, defaultSystem, Skeleton as ChakraSkeleton } from "@chakra-ui/react";
import { Card as MantineCard, MantineProvider, Skeleton as MantineSkeleton, Text } from "@mantine/core";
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
const Bootstrap = () => <section>{use() ? people.map((p) => <div key={p} className="card mb-3"><div className="card-body"><h5 className="card-title">{p}</h5><p className="card-text">A line about them</p><span className="badge text-bg-primary">Member</span></div></div>) : <p className="placeholder-glow"><span className="placeholder col-7" /> <span className="placeholder col-4" /></p>}</section>;
const Chakra = () => <ChakraProvider value={defaultSystem}><section>{use() ? people.map((p) => <ChakraCard.Root key={p} mb="4"><ChakraCard.Header>{p}</ChakraCard.Header><ChakraCard.Body>A line about them</ChakraCard.Body></ChakraCard.Root>) : <ChakraSkeleton height="60px" />}</section></ChakraProvider>;
const Mantine = () => <MantineProvider><section>{use() ? people.map((p) => <MantineCard key={p} withBorder mb="md"><Text fw={600}>{p}</Text><Text size="sm">A line about them</Text></MantineCard>) : <MantineSkeleton height={60} />}</section></MantineProvider>;
createRoot(document.getElementById("root")).render(React.createElement({ antd: Antd, mui: Mui, rls: Rls, bootstrap: Bootstrap, chakra: Chakra, mantine: Mantine }[kit]));
