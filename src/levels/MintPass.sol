// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC721Receiver {
    function onERC721Received(address operator, address from, uint256 tokenId, bytes calldata data)
        external
        returns (bytes4);
}

/// @title MintPass
/// @notice Reto 18. Objetivo: saltarte el límite de 1 por cartera (totalMinted >= 3).
/// @dev Vulnerabilidad: reentrada por el callback de safeMint. El contrato notifica al
///      receptor con onERC721Received ANTES de apuntar que ya ha minteado (viola
///      checks-effects-interactions). Un contrato atacante reentra en mint() desde ese
///      callback y acuña varios pases pese al límite de uno.
///      Varios mints de NFTs han sido vaciados exactamente así por abusar de _safeMint.
contract MintPass {
    uint256 public totalMinted;
    uint256 public constant MAX_PER_WALLET = 1;
    mapping(address => uint256) public minted;
    mapping(uint256 => address) public ownerOf;

    function mint() external {
        require(minted[msg.sender] < MAX_PER_WALLET, "ya tienes tu pase");
        uint256 id = totalMinted;
        ownerOf[id] = msg.sender;
        totalMinted += 1;

        // BUG: avisa al receptor ANTES de actualizar minted[msg.sender].
        if (msg.sender.code.length > 0) {
            require(
                IERC721Receiver(msg.sender).onERC721Received(msg.sender, address(0), id, "") == 0x150b7a02,
                "receptor no valido"
            );
        }

        minted[msg.sender] += 1; // demasiado tarde: ya se pudo reentrar
    }
}
