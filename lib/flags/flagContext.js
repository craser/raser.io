// ABOUTME: The LaunchDarkly context every flag is evaluated for, in the browser and on the server alike.
// ABOUTME: One shared context means a flag that shows a feature's UI also switches its endpoint, with no drift.

export const FLAG_CONTEXT = {
    kind: 'user',
    key: 'example-user-key',
    name: 'Sandy'
};
