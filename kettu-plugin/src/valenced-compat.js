function createVendettaCompat(valenced) {
    let storageStore = null;

    function getStorageStore() {
        if (storageStore) return storageStore;

        const fs = valenced.modules.native.fs;
        const storagePath = `${fs.getConstants().files}/key-intercept-kettu-plugin-storage.json`;
        let values = {};
        if (fs.existsSync(storagePath)) {
            const contents = fs.readFileSync(storagePath);
            if (contents) {
                values = JSON.parse(contents);
                if (!values || typeof values !== "object" || Array.isArray(values)) {
                    throw new Error("Kettu plugin storage must contain a JSON object");
                }
            }
        }

        storageStore = new Proxy(values, {
            set(target, property, value) {
                if (typeof property !== "string") return Reflect.set(target, property, value);
                target[property] = value;
                fs.writeFileSync(storagePath, JSON.stringify(target));
                return true;
            }
        });
        return storageStore;
    }

    function findByProps(...props) {
        if (props.length === 0) return null;
        const finders = valenced.modules.finders;
        const result = finders.lookupModule(finders.filters.withProps(...props));
        return Array.isArray(result) ? result[0] ?? null : null;
    }

    return {
        metro: {
            findByProps,
            common: {
                React: valenced.react.React,
                ReactNative: valenced.react.ReactNative
            }
        },
        patcher: {
            before(method, target, callback) {
                return valenced.patcher.before(target, method, callback);
            }
        },
        storage: {
            createMMKVBackend: getStorageStore,
            createStorage: backend => backend,
            wrapSync: store => store
        },
        plugin: {
            get storage() {
                return getStorageStore();
            }
        },
        ui: {}
    };
}
