// Things on the scene that wait for a model still on its way, remembered without being kept (24 December 2026).
//
// A stand-in (the classic fish, a prop built from boxes) is dressed in its model when that arrives. A plain list of them held each one, and through
// `parent` the whole scene it stands in: every shape, picture and character of a pool long left, for as long as the model did not come, and some
// never do (the fish is fetched only for a shift with the fish kid, a margarita glass only at the pools with a bar). The hour-long Windows test found
// it: about 31 MB more after every shift. Weak references let a pool go when it is taken down; one still on the scene is dressed as before.
export class Waiting {
  constructor() {
    this.refs = new Set();
  }
  get size() {
    return this.refs.size;
  }
  add(thing) {
    // (the ones already gone are forgotten now and then, so the list itself stays short)
    if (this.refs.size >= 48) for (const ref of this.refs) if (!ref.deref()) this.refs.delete(ref);
    this.refs.add(new WeakRef(thing));
  }
  // Everything still there, once: the list is empty after.
  take() {
    const here = [];
    for (const ref of this.refs) {
      const thing = ref.deref();
      if (thing) here.push(thing);
    }
    this.refs.clear();
    return here;
  }
}
