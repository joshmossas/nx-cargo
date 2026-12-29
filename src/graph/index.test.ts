import {
    CreateDependenciesContext,
    DependencyType,
    RawProjectGraphDependency,
} from "@nx/devkit";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import {
    CargoDependency,
    CargoMetadata,
    CargoPackage,
    CargoProject,
    createDependencies,
    isWorkspaceMetadata,
    translateDependenciesForNx,
} from "./index";

function cargoPackageFactory(
    name: string,
    id: string,
    dependencies: CargoDependency[] = [],
): CargoPackage {
    return {
        name: name,
        version: "",
        id: id,
        license: "",
        license_file: null,
        description: "",
        source: null,
        dependencies: dependencies,
        targets: [],
        features: {},
        manifest_path: "",
        metadata: undefined,
        publish: undefined,
        authors: [],
        categories: [],
        keywords: [],
        readme: null,
        repository: null,
        homepage: null,
        documentation: null,
        edition: "",
        links: undefined,
        default_run: undefined,
        rust_version: "",
    };
}

describe("isWorkspaceMetadata()", () => {
    const memberFoo = "path+file:///workspace/foo";
    const memberBar = "path+file:///workspace/bar";
    const memberBaz = "file:///workspace/baz";
    test("workspace with multiple members", () => {
        const meta: CargoMetadata = {
            packages: [
                cargoPackageFactory("foo", memberFoo),
                cargoPackageFactory("bar", memberBar),
                cargoPackageFactory("baz", memberBaz),
            ],
            workspace_members: [memberFoo, memberBar, memberBaz],
            workspace_default_members: [memberFoo, memberBar, memberBaz],
            resolve: {
                nodes: [],
                root: undefined,
            },
            target_directory: "/workspace/target",
            version: 0,
            workspace_root: "/workspace",
            metadata: undefined,
        };
        expect(isWorkspaceMetadata(meta)).toBe(true);
    });
    test("workspace with one member", () => {
        const meta: CargoMetadata = {
            packages: [cargoPackageFactory("foo", memberFoo)],
            workspace_members: [memberFoo],
            workspace_default_members: [memberFoo],
            resolve: {
                nodes: [],
                root: undefined,
            },
            target_directory: "/workspace/target",
            version: 0,
            workspace_root: "/workspace",
            metadata: undefined,
        };
        expect(isWorkspaceMetadata(meta)).toBe(true);
    });
    test("non-workspace", () => {
        const meta: CargoMetadata = {
            packages: [cargoPackageFactory("foo", memberFoo)],
            workspace_members: [memberFoo],
            workspace_default_members: [memberFoo],
            resolve: {
                nodes: [],
                root: undefined,
            },
            target_directory: "/workspace/foo/target",
            version: 0,
            workspace_root: "/workspace/foo",
            metadata: undefined,
        };
        expect(isWorkspaceMetadata(meta)).toBe(false);
    });
});

test("translateDependenciesForNx", () => {
    const ctx: CreateDependenciesContext = {
        externalNodes: {},
        projects: {
            foo: {
                root: "libs/foo",
            },
            bar: {
                name: "bar",
                root: "libs/bar",
            },
            randomName: {
                name: "randomName",
                root: "libs/baz",
            },
        },
        nxJsonConfiguration: {},
        fileMap: {
            nonProjectFiles: [],
            projectFileMap: {},
        },
        filesToProcess: {
            nonProjectFiles: [],
            projectFileMap: {},
        },
        workspaceRoot: "/superapp",
    };
    const cargoProjects = new Map<string, CargoProject>();
    cargoProjects.set("/superapp/libs/foo", {
        projectDir: "/superapp/libs/foo",
        manifestPath: "/superapp/libs/foo/Cargo.toml",
        dependencyProjectDirs: [],
    });
    cargoProjects.set("/superapp/libs/bar", {
        projectDir: "/superapp/libs/bar",
        manifestPath: "/superapp/libs/bar/Cargo.toml",
        dependencyProjectDirs: [],
    });
    cargoProjects.set("/superapp/libs/baz", {
        projectDir: "/superapp/libs/baz",
        manifestPath: "/superapp/libs/baz/Cargo.toml",
        dependencyProjectDirs: [],
    });
    let result = translateDependenciesForNx(ctx, cargoProjects);
    expect(result.length).toBe(0);
    cargoProjects.set("/superapp/libs/foo", {
        projectDir: "/superapp/libs/foo",
        manifestPath: "/superapp/libs/foo/Cargo.toml",
        dependencyProjectDirs: ["/superapp/libs/bar", "/superapp/libs/baz"],
    });
    cargoProjects.set("/superapp/libs/bar", {
        projectDir: "/superapp/libs/bar",
        manifestPath: "/superapp/libs/bar/Cargo.toml",
        dependencyProjectDirs: ["/superapp/libs/baz"],
    });
    result = translateDependenciesForNx(ctx, cargoProjects);
    expect(result.length).toBe(3);
    const expectedResult: RawProjectGraphDependency[] = [
        {
            source: "foo",
            sourceFile: "libs/foo/Cargo.toml",
            target: "bar",
            type: DependencyType.static,
        },
        {
            source: "foo",
            sourceFile: "libs/foo/Cargo.toml",
            target: "randomName",
            type: DependencyType.static,
        },
        {
            source: "bar",
            sourceFile: "libs/bar/Cargo.toml",
            target: "randomName",
            type: DependencyType.static,
        },
    ];
    expect(result).toStrictEqual(expectedResult);
});

// These run the real `cargo metadata` against a workspace on disk. The crates only have path
// dependencies, so nothing is downloaded. The first time cargo runs on a CI machine can take several
// seconds, hence the timeout.
describe("createDependencies()", { timeout: 30_000 }, () => {
    const originalCwd = process.cwd();
    const originalEnv = process.env;
    let workspaceRoot: string;

    beforeEach(() => {
        workspaceRoot = fs.realpathSync(
            fs.mkdtempSync(path.join(os.tmpdir(), "nx-rust-graph-")),
        );
        process.chdir(workspaceRoot);
        // these make createDependencies() return early, so ignore them if they're set in the shell or CI
        process.env = { ...originalEnv };
        delete process.env["NX_SKIP_GRAPH"];
        delete process.env["NX_SKIP_RUST_GRAPH"];
    });

    afterEach(() => {
        process.chdir(originalCwd);
        process.env = originalEnv;
        fs.rmSync(workspaceRoot, { recursive: true, force: true });
    });

    function writeFile(file: string, content: string) {
        const fullPath = path.join(workspaceRoot, file);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, content);
    }

    function writeCargoWorkspace(dir: string, members: string[]) {
        writeFile(
            path.join(dir, "Cargo.toml"),
            `[workspace]\nresolver = "2"\nmembers = ${JSON.stringify(
                members,
            )}\n`,
        );
    }

    /** Writes a crate that is also an NX project */
    function writeCrate(dir: string, dependencies: string[] = []) {
        const name = path.basename(dir);
        const deps = dependencies.map(
            (dep) => `${dep} = { path = "../${dep}" }`,
        );
        writeFile(
            path.join(dir, "Cargo.toml"),
            [
                "[package]",
                `name = "${name}"`,
                'version = "0.1.0"',
                'edition = "2021"',
                "",
                "[dependencies]",
                ...deps,
                "",
            ].join("\n"),
        );
        writeFile(path.join(dir, "src/lib.rs"), "");
        writeFile(path.join(dir, "project.json"), JSON.stringify({ name }));
    }

    /** Returns the graph as a sorted list of "source -> target" */
    async function getEdges(projectDirs: string[]): Promise<string[]> {
        const result = await createDependencies(undefined, {
            externalNodes: {},
            projects: Object.fromEntries(
                projectDirs.map((dir) => [path.basename(dir), { root: dir }]),
            ),
            nxJsonConfiguration: {},
            fileMap: { nonProjectFiles: [], projectFileMap: {} },
            filesToProcess: { nonProjectFiles: [], projectFileMap: {} },
            workspaceRoot,
        });
        return result.map((dep) => `${dep.source} -> ${dep.target}`).sort();
    }

    test("members keep their own dependencies when the workspace root is not an NX project", async () => {
        writeCargoWorkspace(".", ["crates/*"]);
        // Sorts first, so it's the crate that would be mistaken for the workspace. It has no dependencies
        // of its own, which means any false edge shows up.
        writeCrate("crates/accounts");
        writeCrate("crates/api", ["ledger", "rpc"]);
        writeCrate("crates/ledger");
        writeCrate("crates/rpc");

        const edges = await getEdges([
            "crates/accounts",
            "crates/api",
            "crates/ledger",
            "crates/rpc",
        ]);
        expect(edges).toStrictEqual(["api -> ledger", "api -> rpc"]);
    });

    test("a single member does not depend on itself when the workspace root is not an NX project", async () => {
        writeCargoWorkspace(".", ["crates/*"]);
        writeCrate("crates/ledger");

        expect(await getEdges(["crates/ledger"])).toStrictEqual([]);
    });

    test("the workspace depends on its members when it is an NX project", async () => {
        writeCargoWorkspace("rust", ["crates/*"]);
        writeFile("rust/project.json", JSON.stringify({ name: "rust" }));
        writeCrate("rust/crates/api", ["ledger"]);
        writeCrate("rust/crates/ledger");

        const edges = await getEdges([
            "rust",
            "rust/crates/api",
            "rust/crates/ledger",
        ]);
        expect(edges).toStrictEqual([
            "api -> ledger",
            "rust -> api",
            "rust -> ledger",
        ]);
    });

    test("a standalone crate does not depend on itself", async () => {
        writeCrate("crates/ledger");

        expect(await getEdges(["crates/ledger"])).toStrictEqual([]);
    });

    test("standalone crates only depend on their direct dependencies", async () => {
        writeCrate("crates/api", ["ledger"]);
        writeCrate("crates/ledger", ["models"]);
        writeCrate("crates/models");

        const edges = await getEdges([
            "crates/api",
            "crates/ledger",
            "crates/models",
        ]);
        expect(edges).toStrictEqual(["api -> ledger", "ledger -> models"]);
    });
});
