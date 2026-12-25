<script>
  let rows = $state();
  let n = $state(0);
  setTimeout(() => { rows = [1, 2, 3, 4]; }, +(sessionStorage.w ?? 150));
</script>
<main><h1>Orders</h1><button id="b" onclick={() => n++}>pressed {n}</button><section>{#if rows}{#each rows as r}<p>Row number {r} of the list</p>{/each}{:else}<div class="bone"></div><div class="bone"></div>{/if}</section></main>
