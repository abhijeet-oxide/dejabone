// The skeletons a careful developer draws by hand: the page's own cards and
// grid, one placeholder for each line, picture and button, the right number of
// rows. Only the widths of the texts are guessed, because nobody knows them.
import { Fragment } from "react";

const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));

export const draw = ({ Line, Face, Box }) => ({
  today: () => (
    <>
      <section className="notice card"><div style={{ flex: 1 }}><b><Line w="30%" /></b><small><Line w="35%" /></small></div><Box w={110} h={36} /></section>
      <div className="stats">{times(4, (i) => <div className="card" key={i}><small><Line w="40%" /></small><strong><Line w="50%" /></strong><small><Line w="70%" /></small></div>)}</div>
      <div className="split">
        <section className="card"><h2><Line w="25%" /></h2>
          <table><tbody>{times(6, (i) => <tr key={i}>{[90, 140, 70, 40].map((w, j) => <td key={j}>{i && !j ? <span className="cell"><Face /><Line w={w} /></span> : <Line w={w} />}</td>)}</tr>)}</tbody></table>
        </section>
        <section className="card"><h2><Line w="50%" /></h2><div className="top">{times(4, (i) => <Fragment key={i}><div><Line w={70} /><small><Line w={16} /></small></div><Box w="100%" h={8} /></Fragment>)}</div></section>
      </div>
    </>
  ),
  shop: () => (
    <div className="goods">{times(8, (i) => (
      <article className="card" key={i}><Box h={150} /><div className="body"><b><Line w="50%" /></b><small><Line w="80%" /></small><div className="row"><span className="price"><Line w={50} /></span><Box w={56} h={36} /></div></div></article>
    ))}</div>
  ),
  inbox: () => (
    <div className="mail">
      <section className="card list"><ul>{times(7, (i) => <li key={i}><Face /><div><b><Line w="40%" /></b><Line w="60%" /><small><Line w="90%" /></small></div></li>)}</ul></section>
      <section className="card open"><h1><Line w="30%" /></h1><div className="who"><Face /><div style={{ flex: 1 }}><b><Line w={90} /></b><small><Line w={90} /></small></div></div>{times(3, (i) => <p key={i}><Line w="100%" /><Line w="60%" /></p>)}<Box w={70} h={36} /></section>
    </div>
  ),
});
export const loading = (kit) => {
  const pages = draw(kit);
  return ({ page, loading, children }) => (loading ? pages[page]() : children);
};
