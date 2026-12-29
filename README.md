# nx-rust

An [Nx](https://nx.dev) plugin that adds dependency graph support for Rust projects.

Nx doesn't know how your crates depend on each other. This plugin reads that from Cargo and adds it to the Nx project graph, so things like `nx affected`, `nx graph` and `dependsOn: ["^build"]` work with your Rust projects.

It supports:

- Cargo workspaces
- Multiple Cargo workspaces in the same repo, including dependencies between them
- Standalone crates that aren't part of a workspace

## Usage

You need Node.js 22.12 or newer, and `cargo` on your `PATH`.

1. Install the package:

    ```sh
    pnpm add -D nx-rust
    ```

2. Add it to the plugins in your `nx.json`:

    ```json
    {
        "plugins": ["nx-rust"]
    }
    ```

3. Add a `project.json` next to the `Cargo.toml` of every crate you want in the graph:

    ```json
    {
        "name": "my-crate",
        "targets": {
            "build": {
                "command": "cargo build -p my-crate"
            },
            "test": {
                "command": "cargo test -p my-crate"
            }
        }
    }
    ```

Run `nx graph` to see the result.

## How it works

The plugin runs `cargo metadata` for the `Cargo.toml` files that have a `project.json` next to them. When one Nx project has a path dependency on another, that dependency is added to the graph. Crates without a `project.json` and crates from a registry are left out.

The root of a Cargo workspace can be an Nx project too. If it has a `project.json`, it depends on all of the workspace's members.

## Scope

This plugin only does the dependency graph. It doesn't include generators or executors, and it won't infer tasks for you.

That's on purpose. I prefer to keep Nx simple: it knows how projects relate to each other and runs the commands I give it. In my own projects I define every task explicitly with `command`, `commands` or the `nx:run-commands` executor, so it's always clear what will run, and `cargo` works the same way it does outside of Nx.

Bug reports and improvements to the dependency graph are welcome. I don't plan to add features outside of that. (I might consider generators down the line since their scope can be constrained, but no promises)

## Options

```json
{
    "plugins": [
        {
            "plugin": "nx-rust",
            "options": { "ignoreCargoErrors": true }
        }
    ]
}
```

| Option              | Default | Description                                                                          |
| ------------------- | ------- | ------------------------------------------------------------------------------------ |
| `ignoreCargoErrors` | `false` | Log a warning and skip the project when `cargo metadata` fails, instead of throwing. |

## Environment variables

Set `NX_SKIP_RUST_GRAPH` or `NX_SKIP_GRAPH` to `true` to skip reading the Rust dependencies. This is useful in environments where `cargo` isn't installed. If both are set, `NX_SKIP_GRAPH` is used.

## Credits

This started as a fork of [`@nxrs/cargo`](https://github.com/nxrs/cargo) by Danny McGee. The main reason for the fork was to support multiple Cargo workspaces in one repo.

## License

[MIT](./LICENSE)
