/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/the_insider.json`.
 */
export type TheInsider = {
  "address": "GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex",
  "metadata": {
    "name": "theInsider",
    "version": "0.1.0",
    "spec": "0.1.0"
  },
  "instructions": [
    {
      "name": "abort",
      "docs": [
        "Calls off a table whose setup stalled (a player never sealed, or VRF never answered).",
        "Once trading starts, deadlines guarantee progress and a game cannot be called off."
      ],
      "discriminator": [
        73,
        205,
        102,
        177,
        241,
        200,
        145,
        80
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelLobby",
      "docs": [
        "The host can call the table off before it starts; after a timeout, anyone can."
      ],
      "discriminator": [
        241,
        47,
        118,
        95,
        81,
        67,
        137,
        13
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "wallet0",
          "writable": true
        },
        {
          "name": "wallet1",
          "writable": true
        },
        {
          "name": "wallet2",
          "writable": true
        },
        {
          "name": "wallet3",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "closeTable",
      "docs": [
        "Commits the result to Solana and hands the room back to this program, ready to settle."
      ],
      "discriminator": [
        149,
        214,
        44,
        14,
        190,
        244,
        132,
        48
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "createRoom",
      "discriminator": [
        130,
        166,
        32,
        2,
        247,
        120,
        178,
        53
      ],
      "accounts": [
        {
          "name": "host",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "host"
              },
              {
                "kind": "arg",
                "path": "id"
              }
            ]
          }
        },
        {
          "name": "secret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  99,
                  114,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "id",
          "type": "u64"
        },
        {
          "name": "stake",
          "type": "u64"
        }
      ]
    },
    {
      "name": "deal",
      "docs": [
        "Anyone can trigger the deal; nobody learns anything from it but their own seat."
      ],
      "discriminator": [
        128,
        0,
        138,
        208,
        72,
        249,
        203,
        239
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "secret",
            "seat0",
            "seat1",
            "seat2",
            "seat3"
          ]
        },
        {
          "name": "secret",
          "writable": true
        },
        {
          "name": "seat0",
          "writable": true
        },
        {
          "name": "seat1",
          "writable": true
        },
        {
          "name": "seat2",
          "writable": true
        },
        {
          "name": "seat3",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "delegateSeat",
      "discriminator": [
        53,
        85,
        50,
        81,
        161,
        68,
        71,
        212
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room"
        },
        {
          "name": "bufferSeat",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "seat"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                234,
                224,
                38,
                131,
                24,
                126,
                145,
                62,
                80,
                240,
                59,
                92,
                253,
                80,
                143,
                101,
                133,
                4,
                235,
                202,
                230,
                187,
                115,
                8,
                68,
                173,
                65,
                68,
                224,
                220,
                58,
                229
              ]
            }
          }
        },
        {
          "name": "delegationRecordSeat",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "seat"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataSeat",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "seat"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "seat",
          "writable": true
        },
        {
          "name": "validator"
        },
        {
          "name": "ownerProgram",
          "address": "GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        }
      ]
    },
    {
      "name": "delegateTable",
      "docs": [
        "Delegates the secret and then the room. Requires all four seats to be delegated already,",
        "so a table can never reach the rollup half-seated."
      ],
      "discriminator": [
        161,
        66,
        67,
        113,
        58,
        219,
        238,
        170
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "bufferRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                234,
                224,
                38,
                131,
                24,
                126,
                145,
                62,
                80,
                240,
                59,
                92,
                253,
                80,
                143,
                101,
                133,
                4,
                235,
                202,
                230,
                187,
                115,
                8,
                68,
                173,
                65,
                68,
                224,
                220,
                58,
                229
              ]
            }
          }
        },
        {
          "name": "delegationRecordRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "bufferSecret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "secret"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                234,
                224,
                38,
                131,
                24,
                126,
                145,
                62,
                80,
                240,
                59,
                92,
                253,
                80,
                143,
                101,
                133,
                4,
                235,
                202,
                230,
                187,
                115,
                8,
                68,
                173,
                65,
                68,
                224,
                220,
                58,
                229
              ]
            }
          }
        },
        {
          "name": "delegationRecordSecret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "secret"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataSecret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "secret"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "secret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  99,
                  114,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "validator"
        },
        {
          "name": "ownerProgram",
          "address": "GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "finalize",
      "docs": [
        "Crashes the doomed corporation, judges the vote and publishes the whole dossier."
      ],
      "discriminator": [
        171,
        61,
        218,
        56,
        127,
        115,
        12,
        217
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "secret",
            "seat0",
            "seat1",
            "seat2",
            "seat3"
          ]
        },
        {
          "name": "secret",
          "writable": true
        },
        {
          "name": "seat0",
          "writable": true
        },
        {
          "name": "seat1",
          "writable": true
        },
        {
          "name": "seat2",
          "writable": true
        },
        {
          "name": "seat3",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "joinRoom",
      "docs": [
        "Takes the next seat and puts the stake in the pot. `session` is a throwaway key that",
        "signs the moves; payouts go to `wallet`."
      ],
      "discriminator": [
        95,
        232,
        188,
        81,
        124,
        130,
        78,
        139
      ],
      "accounts": [
        {
          "name": "wallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "seat",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "sessionAccount",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        },
        {
          "name": "session",
          "type": "pubkey"
        },
        {
          "name": "sessionLamports",
          "type": "u64"
        },
        {
          "name": "isBot",
          "type": "bool"
        }
      ]
    },
    {
      "name": "lockEntropy",
      "docs": [
        "Each player adds private randomness before the oracle is asked for its own, so the",
        "oracle (which runs outside the enclave) never learns who the Insider is."
      ],
      "discriminator": [
        220,
        155,
        117,
        142,
        226,
        101,
        137,
        33
      ],
      "accounts": [
        {
          "name": "session",
          "writable": true,
          "signer": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "seat",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "entropy",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "openHands",
      "docs": [
        "Publishes finished hands (seats and the secret) on Solana, so anyone can audit the deal.",
        "Separate from `close_table`, and at most three at a time, because a commit has to fit in",
        "one Solana transaction and must never hold up the payout."
      ],
      "discriminator": [
        194,
        235,
        119,
        55,
        240,
        97,
        148,
        180
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "baseAccount"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "receiveRandomness",
      "docs": [
        "VRF callback. Only the VRF program's scoped identity can sign this."
      ],
      "discriminator": [
        118,
        124,
        23,
        234,
        168,
        81,
        207,
        220
      ],
      "accounts": [
        {
          "name": "vrfProgramIdentity",
          "docs": [
            "Scoped VRF identity PDA, bound to this program. Its presence as a signer proves",
            "the callback was issued by the VRF program for this program."
          ],
          "signer": true,
          "address": "4UNixXTw9qcWUviT7XeUtMcxhx4tvqHthtnGdaDb6smz"
        },
        {
          "name": "secret",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "randomness",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "requestDeal",
      "discriminator": [
        33,
        8,
        55,
        83,
        144,
        145,
        124,
        236
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "secret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  99,
                  114,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "oracleQueue",
          "writable": true,
          "address": "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc"
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "resolveRound",
      "docs": [
        "Runs as soon as everyone has acted, or after the deadline. Absent seats pass."
      ],
      "discriminator": [
        165,
        114,
        237,
        158,
        1,
        36,
        70,
        254
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "secret",
            "seat0",
            "seat1",
            "seat2",
            "seat3"
          ]
        },
        {
          "name": "secret",
          "writable": true
        },
        {
          "name": "seat0",
          "writable": true
        },
        {
          "name": "seat1",
          "writable": true
        },
        {
          "name": "seat2",
          "writable": true
        },
        {
          "name": "seat3",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "sealSeat",
      "docs": [
        "Only the seat's own session key can read it."
      ],
      "discriminator": [
        43,
        184,
        56,
        16,
        88,
        119,
        37,
        248
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "seat",
          "writable": true
        },
        {
          "name": "permission",
          "accounts": [
            {
              "name": "permission",
              "writable": true
            },
            {
              "name": "permissionProgram",
              "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
            },
            {
              "name": "ephemeralVault",
              "writable": true,
              "address": "MagicVau1t999999999999999999999999999999999"
            },
            {
              "name": "magicProgram",
              "address": "Magic11111111111111111111111111111111111111"
            }
          ]
        }
      ],
      "args": []
    },
    {
      "name": "sealSecret",
      "docs": [
        "Nobody can read the secret: private, with an empty member list."
      ],
      "discriminator": [
        229,
        126,
        135,
        42,
        209,
        78,
        71,
        185
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "secret",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  99,
                  114,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "permission",
          "accounts": [
            {
              "name": "permission",
              "writable": true
            },
            {
              "name": "permissionProgram",
              "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
            },
            {
              "name": "ephemeralVault",
              "writable": true,
              "address": "MagicVau1t999999999999999999999999999999999"
            },
            {
              "name": "magicProgram",
              "address": "Magic11111111111111111111111111111111111111"
            }
          ]
        }
      ],
      "args": []
    },
    {
      "name": "settle",
      "docs": [
        "Pays the pot according to the result the rollup committed. Anyone can call it."
      ],
      "discriminator": [
        175,
        42,
        185,
        87,
        144,
        131,
        102,
        212
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "wallet0",
          "writable": true
        },
        {
          "name": "wallet1",
          "writable": true
        },
        {
          "name": "wallet2",
          "writable": true
        },
        {
          "name": "wallet3",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "submitOrder",
      "discriminator": [
        230,
        150,
        200,
        53,
        92,
        208,
        109,
        108
      ],
      "accounts": [
        {
          "name": "session",
          "writable": true,
          "signer": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "seat",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "round",
          "type": "u8"
        },
        {
          "name": "order",
          "type": {
            "array": [
              "u8",
              3
            ]
          }
        },
        {
          "name": "claim",
          "type": "u8"
        }
      ]
    },
    {
      "name": "submitVote",
      "discriminator": [
        115,
        242,
        100,
        0,
        49,
        178,
        242,
        133
      ],
      "accounts": [
        {
          "name": "session",
          "writable": true,
          "signer": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "room",
          "writable": true,
          "relations": [
            "seat"
          ]
        },
        {
          "name": "seat",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "suspect",
          "type": "u8"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "room",
      "discriminator": [
        156,
        199,
        67,
        27,
        222,
        23,
        185,
        94
      ]
    },
    {
      "name": "seat",
      "discriminator": [
        90,
        228,
        22,
        90,
        162,
        86,
        173,
        26
      ]
    },
    {
      "name": "secret",
      "discriminator": [
        17,
        168,
        51,
        21,
        155,
        143,
        2,
        68
      ]
    }
  ],
  "events": [
    {
      "name": "settled",
      "discriminator": [
        232,
        210,
        40,
        17,
        142,
        124,
        145,
        238
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "wrongPhase",
      "msg": "Not possible in this phase"
    },
    {
      "code": 6001,
      "name": "stakeTooHigh",
      "msg": "Stake is above the limit"
    },
    {
      "code": 6002,
      "name": "seatTaken",
      "msg": "That seat is taken"
    },
    {
      "code": 6003,
      "name": "alreadySeated",
      "msg": "This wallet already has a seat"
    },
    {
      "code": 6004,
      "name": "badSession",
      "msg": "Session key is missing or already used"
    },
    {
      "code": 6005,
      "name": "notHost",
      "msg": "Only the host can do this"
    },
    {
      "code": 6006,
      "name": "tableNotFull",
      "msg": "All four seats must be filled and delegated"
    },
    {
      "code": 6007,
      "name": "alreadyDone",
      "msg": "Already done"
    },
    {
      "code": 6008,
      "name": "notSealed",
      "msg": "Accounts are not sealed yet"
    },
    {
      "code": 6009,
      "name": "notReady",
      "msg": "Randomness has not arrived yet"
    },
    {
      "code": 6010,
      "name": "badOrder",
      "msg": "Invalid order, claim or vote"
    },
    {
      "code": 6011,
      "name": "tooEarly",
      "msg": "Too early"
    },
    {
      "code": 6012,
      "name": "tooLate",
      "msg": "Time is up"
    },
    {
      "code": 6013,
      "name": "wrongTable",
      "msg": "That account belongs to another table"
    },
    {
      "code": 6014,
      "name": "wrongWallet",
      "msg": "Payout wallets do not match the table"
    }
  ],
  "types": [
    {
      "name": "phase",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "lobby"
          },
          {
            "name": "dealing"
          },
          {
            "name": "trading"
          },
          {
            "name": "voting"
          },
          {
            "name": "finished"
          },
          {
            "name": "cancelled"
          },
          {
            "name": "settled"
          }
        ]
      }
    },
    {
      "name": "room",
      "docs": [
        "Public table state."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "host",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "stake",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "phase",
            "type": {
              "defined": {
                "name": "phase"
              }
            }
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "touchedAt",
            "docs": [
              "Last moment the table made progress; stalled tables can be aborted."
            ],
            "type": "i64"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "seated",
            "type": "u8"
          },
          {
            "name": "bots",
            "type": "u8"
          },
          {
            "name": "wallets",
            "type": {
              "array": [
                "pubkey",
                4
              ]
            }
          },
          {
            "name": "sessions",
            "type": {
              "array": [
                "pubkey",
                4
              ]
            }
          },
          {
            "name": "sealed",
            "docs": [
              "Bits 0-3: seats sealed. Bit 4: secret sealed."
            ],
            "type": "u8"
          },
          {
            "name": "locked",
            "docs": [
              "Seats that locked their private entropy."
            ],
            "type": "u8"
          },
          {
            "name": "round",
            "type": "u8"
          },
          {
            "name": "acted",
            "docs": [
              "Seats that acted in the current round or vote."
            ],
            "type": "u8"
          },
          {
            "name": "prices",
            "type": {
              "array": [
                "i32",
                3
              ]
            }
          },
          {
            "name": "history",
            "docs": [
              "Opening prices, then the clearing price of each round."
            ],
            "type": {
              "array": [
                {
                  "array": [
                    "i32",
                    3
                  ]
                },
                4
              ]
            }
          },
          {
            "name": "claims",
            "docs": [
              "Public claims: 0 silent, 1-3 \"corp n-1 is clean\", 4-6 \"corp n-4 is rotten\"."
            ],
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    4
                  ]
                },
                3
              ]
            }
          },
          {
            "name": "insider",
            "type": "u8"
          },
          {
            "name": "doomed",
            "type": "u8"
          },
          {
            "name": "caught",
            "type": "bool"
          },
          {
            "name": "worth",
            "type": {
              "array": [
                "u32",
                4
              ]
            }
          },
          {
            "name": "votes",
            "type": {
              "array": [
                "u8",
                4
              ]
            }
          },
          {
            "name": "orders",
            "type": {
              "array": [
                {
                  "array": [
                    {
                      "array": [
                        "u8",
                        3
                      ]
                    },
                    4
                  ]
                },
                3
              ]
            }
          },
          {
            "name": "seed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "seat",
      "docs": [
        "Private to one player: only `session` can read it."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "room",
            "type": "pubkey"
          },
          {
            "name": "session",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "entropy",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "isInsider",
            "type": "bool"
          },
          {
            "name": "tip",
            "docs": [
              "Doomed corporation for the Insider, a clean one for everybody else."
            ],
            "type": "u8"
          },
          {
            "name": "credits",
            "type": "i32"
          },
          {
            "name": "shares",
            "type": {
              "array": [
                "i16",
                3
              ]
            }
          },
          {
            "name": "orders",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    3
                  ]
                },
                3
              ]
            }
          },
          {
            "name": "claim",
            "type": "u8"
          },
          {
            "name": "intel",
            "docs": [
              "What an investigation saw: the target's order that round."
            ],
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    3
                  ]
                },
                3
              ]
            }
          },
          {
            "name": "vote",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "secret",
      "docs": [
        "Private to the program: its permission has no members."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "room",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "ready",
            "type": "bool"
          },
          {
            "name": "vrf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "seed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "insider",
            "type": "u8"
          },
          {
            "name": "doomed",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "settled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "room",
            "type": "pubkey"
          },
          {
            "name": "insider",
            "type": "u8"
          },
          {
            "name": "caught",
            "type": "bool"
          },
          {
            "name": "shares",
            "type": {
              "array": [
                "u64",
                4
              ]
            }
          }
        ]
      }
    }
  ]
};
