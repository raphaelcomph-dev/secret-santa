export const environment = {
    // Web app "Quem tirou quem" in playground-fa14b. The API key is public by design: it ships in the page, and what
    // protects the data is the Firestore rules.
    firebase: {
        apiKey: 'AIzaSyClkjyLC0J23svLB0kem7zHTL02wggqf4A',
        authDomain: 'playground-fa14b.firebaseapp.com',
        projectId: 'playground-fa14b',
        appId: '1:739271753690:web:edb3328d00617d7cf3cae3',
    },
    // Named database: it was created with this id, and the first database of a project gets the free quota whatever its id.
    firestoreDatabase: 'quem-tirou-quem',
    useEmulators: false,
};
