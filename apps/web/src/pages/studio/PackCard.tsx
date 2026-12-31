import { usePrice } from "../../studio/account";
import { Grid, spanOf, Tile } from "../../studio/gallery";
import { Cutout, pieces, useOpen } from "../../studio/pack-piece";
import type { ReadyPack } from "../../studio/ready";

/** Uma coleção na lista. */
export function PackCard({ pack, index, className }: { pack: ReadyPack; index: number; className?: string }) {
  const price = usePrice(`pronto/${pack.slug}`);
  const open = useOpen();
  return (
    <Tile
      to={`/colecoes/${pack.slug}`}
      title={pack.name}
      sub={`${pieces(pack)}${price}`}
      hint={pack.description}
      index={index}
      className={className}
      show={(table, host) => table.showPack(host, pack)}
      onClick={(event) => open(event as React.MouseEvent<HTMLAnchorElement>, pack, event.currentTarget.querySelector("img"))}
    >
      <Cutout pack={pack} />
    </Tile>
  );
}

/** Coleções numa grade em que a última fileira sempre fecha. */
export const Packs = ({ packs }: { packs: ReadyPack[] }) => (
  <Grid className="mosaic">
    {packs.map((pack, index) => (
      <PackCard key={pack.slug} pack={pack} index={index} className={spanOf(index, packs.length)} />
    ))}
  </Grid>
);
