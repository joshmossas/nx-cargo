# @joshmossas/nx-cargo

An [Nx](https://nx.dev) plugin that adds the dependencies between your Rust projects to the Nx project graph.

It runs `cargo metadata` for each `Cargo.toml` that sits next to a `project.json`, and turns local (path) dependencies into Nx project dependencies. If the root of a Cargo workspace is an Nx project, it depends on all of the workspace's members.

This plugin doesn't include any generators or executors.

## Usage

`cargo` needs to be on your `PATH`. Install the package, then add it to `nx.json`:

```json
{
    "plugins": ["@joshmossas/nx-cargo"]
}
```

## Options

```json
{
    "plugins": [
        {
            "plugin": "@joshmossas/nx-cargo",
            "options": { "ignoreCargoErrors": true }
        }
    ]
}
```

-   `ignoreCargoErrors`: log a warning and skip the project when `cargo metadata` fails, instead of throwing.

## Environment variables

-   `NX_SKIP_GRAPH` / `NX_SKIP_RUST_GRAPH`: set to `true` or `1` to skip building the Rust graph. `NX_SKIP_GRAPH` takes priority if both are set.
