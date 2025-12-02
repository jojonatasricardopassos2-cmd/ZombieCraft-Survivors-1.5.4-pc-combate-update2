import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { GameState, ZombieType, Language, Biome, NPCType, Quest, Dog, AnimalType, Enchantment, EnchantmentOption, ItemEnchantment } from '../types';
import type { Player, CollectingState, ResourceNode, Item, Tool, Armor, InventorySlot, Building, Portal, NPC, Zombie } from '../types';
import { DAY_DURATION_MS, NIGHT_DURATION_MS, BLOOD_MOON_DURATION_MS, ITEMS, VENDOR_ITEMS, CREATIVE_ITEMS, WORLD_WIDTH, WORLD_HEIGHT, HOTBAR_SLOTS, INVENTORY_SLOTS, CRAFTING_RECIPES, translations, PORTAL_REQUIREMENTS, CHEST_INVENTORY_SLOTS, SMELT_TIME, FUEL_DURATION, QUEST_LIST, ENCHANTMENT_DATA } from '../constants';
import { initAudioManager, playSound } from '../audioManager';
import { SOUNDS } from '../sounds';

interface GameUIProps {
  gameState: GameState;
  setGameState: (state: GameState) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  player: Player;
  setPlayer: React.Dispatch<React.SetStateAction<Player>>;
  day: number;
  isNight: boolean;
  timeInCycle: number;
  isBloodMoon: boolean;
  isRaining: boolean;
  startNewGame: () => void;
  loadGame: () => void;
  saveExists: boolean;
  showSaveMessage: boolean;
  addToInventory: (item: any, quantity?: number) => boolean;
  collectingState: CollectingState | null;
  resources: (ResourceNode | Building | Portal | NPC | Dog)[];
  camera: { x: number; y: number };
  creativeMode: boolean;
  noclip: boolean;
  invisible: boolean;
  giveCreativeItem: (item: Item) => void;
  spawnZombie: (type: ZombieType) => void;
  spawnAnimal: (type: AnimalType) => void;
  teleportPlayer: (pos: {x: number, y: number}) => void;
  manipulatePlayerStat: (stat: 'hp' | 'stamina' | 'energy', change: number) => void;
  updatePlayerInventory: (inventory: InventorySlot[], equipment: { weapon: Tool | null, armor: Armor | null, tool: Tool | null, offHand: InventorySlot }, craftingGrid: InventorySlot[], craftingOutput: InventorySlot) => void;
  handleCraft: (itemId: string) => void;
  toggleBloodMoon: () => void;
  toggleRain: () => void;
  getBiomeAt: (x: number, y: number, dimension: 'OVERWORLD' | 'RUBY') => Biome;
  currentBiome: Biome;
  activePortal: Portal | null;
  updatePlayerAndPortalInventories: (playerInv: InventorySlot[], portalId: string, portalInv: InventorySlot[]) => void;
  enterRubyDimension: () => void;
  isNearReturnPortal: boolean;
  activeChest: Building | null;
  updatePlayerAndChestInventories: (playerInv: InventorySlot[], chestId: string, chestInv: InventorySlot[]) => void;
  activeFurnace: Building | null;
  updatePlayerAndFurnaceInventories: (playerInv: InventorySlot[], furnaceId: string, furnaceInv: InventorySlot[]) => void;
  activeEnchantingTable: Building | null;
  updatePlayerAndEnchantingSlots: (playerInv: InventorySlot[], enchantingSlots: InventorySlot[]) => void;
  enchantmentOptions: EnchantmentOption[];
  setEnchantmentOptions: React.Dispatch<React.SetStateAction<EnchantmentOption[]>>;
  handleEnchant: (enchantment: ItemEnchantment) => void;
  activeNPC: NPC | null;
  showSleepConfirm: boolean;
  setShowSleepConfirm: (show: boolean) => void;
  skipNight: () => void;
  dogBeingNamed: Dog | null;
  handleNamePet: (dogId: string, name: string) => void;
  zombies: Zombie[];
  setZombies: React.Dispatch<React.SetStateAction<Zombie[]>>;
  setDay: React.Dispatch<React.SetStateAction<number>>;
  setIsNight: React.Dispatch<React.SetStateAction<boolean>>;
  setTimeInCycle: React.Dispatch<React.SetStateAction<number>>;
  setIsRaining: React.Dispatch<React.SetStateAction<boolean>>;
  mousePos: { x: number; y: number };
}

const getItemName = (item: Item, lang: Language) => {
    return lang === Language.PT ? item.name_pt : item.name;
};

const getDurabilityColor = (current: number, max: number) => {
    const percentage = (current / max) * 100;
    if (percentage > 50) return 'bg-green-500';
    if (percentage > 25) return 'bg-yellow-500';
    return 'bg-red-500';
};

const MainMenu: React.FC<{
    onPlay: () => void;
    onContinue: () => void;
    saveExists: boolean;
    t: (key: string) => string;
    language: Language;
    setLanguage: (lang: Language) => void;
}> = ({ onPlay, onContinue, saveExists, t, language, setLanguage }) => {
    
    const handleAction = (action: () => void) => {
        playSound(SOUNDS.UI_CLICK);
        initAudioManager();
        action();
    }

    return (
      <div className="absolute inset-0 bg-gray-900 bg-opacity-80 flex flex-col items-center justify-center text-white">
        <h1 className="text-8xl font-bold mb-4 text-red-500" style={{ textShadow: '2px 2px 4px #000' }}>ZombieCraft</h1>
        <h2 className="text-4xl font-semibold mb-12 text-gray-300">Survivors</h2>
        <div className="space-y-4 text-center">
            {saveExists && (
                 <button onClick={() => handleAction(onContinue)} className="w-64 bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-6 rounded-lg text-2xl transition-transform transform hover:scale-105">
                    {t('continue')}
                </button>
            )}
          <button onClick={() => handleAction(onPlay)} className="w-64 bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-lg text-2xl transition-transform transform hover:scale-105">
            {t(saveExists ? 'newGame' : 'play')}
          </button>
           <button onClick={() => { playSound(SOUNDS.UI_CLICK); setLanguage(language === Language.EN ? Language.PT : Language.EN); }} className="w-64 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg text-lg transition-transform transform hover:scale-105 mt-4">
            Language: {language}
          </button>
           <p className="text-xs text-gray-400">Press 'Q' for Inventory, 'Z' to Place Blocks, 'M' for Creative Mode</p>
        </div>
      </div>
    );
};

const HUD: React.FC<{ player: Player; day: number; isNight: boolean; timeInCycle: number; isBloodMoon: boolean; isRaining: boolean; setGameState: (state: GameState) => void; creativeMode: boolean; showSaveMessage: boolean; t: (key: string) => string; language: Language; currentBiome: Biome; isNearReturnPortal: boolean; }> = ({ player, day, isNight, timeInCycle, isBloodMoon, isRaining, setGameState, creativeMode, showSaveMessage, t, language, currentBiome, isNearReturnPortal }) => {
    const cycleDuration = isNight ? (isBloodMoon ? BLOOD_MOON_DURATION_MS : NIGHT_DURATION_MS) : DAY_DURATION_MS;
    const timePercentage = (timeInCycle / cycleDuration) * 100;
    const equippedWeapon = player.weapon;
    const isFirearm = equippedWeapon && ['pistol', 'rifle', 'ak47'].includes(equippedWeapon.toolType);
    const shield = player.offHand.item?.type === 'shield' ? player.offHand.item : null;

    return (
        <>
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black bg-opacity-50 p-2 rounded-lg text-center">
                <p className="text-xl font-bold">{t('day')} {day} {creativeMode && <span className="text-purple-400">{t('creative')}</span>}</p>
                 <p className="text-sm text-gray-300">{t('biome')}: {currentBiome}</p>
                 {isBloodMoon && <p className="text-red-500 font-bold animate-pulse">{t('bloodMoon')}</p>}
                 {isRaining && <p className="text-blue-400 font-bold">{t('rain')}</p>}
                 {player.dimension === 'OVERWORLD' && <div className="w-64 h-4 bg-gray-700 rounded-full overflow-hidden mt-1">
                    <div className="h-full bg-yellow-400" style={{ width: `${isNight ? 100-timePercentage : timePercentage}%` }}></div>
                </div>}
            </div>

            {isNearReturnPortal && (
                 <div className="absolute top-1/4 left-1/2 -translate-x-1/2 bg-purple-800 text-white font-bold py-2 px-4 rounded-lg animate-pulse">
                    {t('returnToOverworld')}
                </div>
            )}
            
            {player.activeQuest && (
                <div className="absolute top-1/4 right-4 bg-yellow-800 bg-opacity-70 p-3 rounded-lg border-2 border-yellow-600">
                    <h3 className="text-lg font-bold text-yellow-300">{t('objective')}</h3>
                    <p>{language === Language.PT ? player.activeQuest.description_pt : player.activeQuest.description_en}</p>
                </div>
            )}
            
            {player.discountEffect && (
                 <div className="absolute top-1/4 left-4 bg-green-800 bg-opacity-70 p-3 rounded-lg border-2 border-green-600">
                    <h3 className="text-lg font-bold text-green-300">Vigor Active!</h3>
                    <p>50% Store Discount</p>
                </div>
            )}

            {showSaveMessage && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-green-500 text-white font-bold py-2 px-4 rounded-lg animate-pulse">
                    {t('gameSaved')}
                </div>
            )}

            <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 p-4 rounded-lg w-72 space-y-2">
                 <div>
                    <span className="text-red-500 font-bold">{t('hp')}:</span>
                    <div className="w-full bg-gray-700 rounded-full h-5">
                        <div className="bg-red-600 h-5 rounded-full" style={{ width: `${creativeMode ? 100 : (player.hp / player.maxHp) * 100}%` }}></div>
                    </div>
                </div>
                <div>
                    <span className="text-blue-500 font-bold">{t('stamina')}:</span>
                    <div className="w-full bg-gray-700 rounded-full h-5">
                        <div className="bg-blue-500 h-5 rounded-full" style={{ width: `${creativeMode ? 100 : (player.stamina / player.maxStamina) * 100}%` }}></div>
                    </div>
                </div>
                 <div>
                    <span className="text-yellow-400 font-bold">{t('energy')}:</span>
                    <div className="w-full bg-gray-700 rounded-full h-5">
                        <div className="bg-yellow-400 h-5 rounded-full" style={{ width: `${creativeMode ? 100 : (player.energy / player.maxEnergy) * 100}%` }}></div>
                    </div>
                </div>
                {shield && shield.durability && shield.durability > 0 && shield.maxDurability && (
                     <div>
                        <span className="text-gray-400 font-bold">{t('shield')}:</span>
                        <div className="w-full bg-gray-700 rounded-full h-5">
                            <div className="bg-gray-400 h-5 rounded-full" style={{ width: `${(shield.durability / shield.maxDurability) * 100}%` }}></div>
                        </div>
                    </div>
                )}
                <div className="text-yellow-600 font-bold">{t('yourCoins')}: {player.money}</div>
                {isFirearm && (
                     <div>
                        <span className="text-yellow-500 font-bold">{t('ammo')}: {player.ammo}</span>
                    </div>
                )}
            </div>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-2">
                {player.inventory.slice(0, HOTBAR_SLOTS).map((slot, index) => (
                    <div key={index} className={`w-16 h-16 bg-gray-800 bg-opacity-70 border-2 rounded-lg flex items-center justify-center relative ${player.activeSlot === index ? 'border-yellow-400 scale-110' : 'border-gray-500'}`}>
                        {slot.item && (
                            <>
                                <div className='w-full h-full flex flex-col items-center justify-center p-1'>
                                    <span className={`text-xs text-ellipsis overflow-hidden whitespace-nowrap w-full text-center ${slot.item.enchantments && slot.item.enchantments.length > 0 ? 'text-purple-400' : ''}`} title={getItemName(slot.item, language)}>{getItemName(slot.item, language)}</span>
                                    <span className='text-lg font-bold'>{slot.item.quantity}</span>
                                </div>
                                {slot.item.durability !== undefined && slot.item.maxDurability !== undefined && (
                                     <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-10/12 h-1.5 bg-gray-900 rounded-full">
                                        <div
                                            className={`h-full rounded-full ${getDurabilityColor(slot.item.durability, slot.item.maxDurability)}`}
                                            style={{ width: `${(slot.item.durability / slot.item.maxDurability) * 100}%` }}
                                        ></div>
                                    </div>
                                )}
                            </>
                        )}
                        <span className="absolute bottom-0 right-1 text-xs">{index + 1}</span>
                    </div>
                ))}
            </div>
             <button onClick={() => { playSound(SOUNDS.UI_CLICK); setGameState(GameState.SHOP); }} className="absolute bottom-24 right-4 bg-yellow-500 hover:bg-yellow-600 text-black font-bold py-2 px-4 rounded-lg hidden">{t('shop')}</button>
        </>
    );
};

const CreativePanel: React.FC<{
    setGameState: (state: GameState) => void;
    spawnZombie: (type: ZombieType) => void;
    spawnAnimal: (type: AnimalType) => void;
    teleportPlayer: (pos: {x:number, y:number}) => void;
    manipulatePlayerStat: (stat: 'hp' | 'stamina' | 'energy', change: number) => void;
    noclip: boolean;
    invisible: boolean;
    isBloodMoon: boolean;
    isRaining: boolean;
    toggleBloodMoon: () => void;
    toggleRain: () => void;
    t: (key: string) => string;
    setZombies: React.Dispatch<React.SetStateAction<Zombie[]>>;
    setPlayer: React.Dispatch<React.SetStateAction<Player>>;
    setDay: React.Dispatch<React.SetStateAction<number>>;
    setIsNight: React.Dispatch<React.SetStateAction<boolean>>;
    setTimeInCycle: React.Dispatch<React.SetStateAction<number>>;
    setIsRaining: React.Dispatch<React.SetStateAction<boolean>>;
}> = (props) => {
    const { setGameState, spawnZombie, spawnAnimal, teleportPlayer, manipulatePlayerStat, noclip, invisible, isBloodMoon, isRaining, toggleBloodMoon, toggleRain, t, setZombies, setPlayer, setDay, setIsNight, setTimeInCycle, setIsRaining } = props;
    const [tpX, setTpX] = useState(Math.floor(WORLD_WIDTH/2).toString());
    const [tpY, setTpY] = useState(Math.floor(WORLD_HEIGHT/2).toString());
    
    const handleClick = (action: () => void) => {
        playSound(SOUNDS.UI_CLICK);
        action();
    };

    return (
        <div className="absolute top-1/4 left-4 bg-gray-800 bg-opacity-80 p-4 rounded-lg w-72 text-sm space-y-2 overflow-y-auto max-h-[70vh]">
            <h3 className="text-lg font-bold text-purple-400 text-center">{t('creativeTools')}</h3>
            <button onClick={() => handleClick(() => setGameState(GameState.CREATIVE_INVENTORY))} className="w-full bg-purple-600 hover:bg-purple-700 p-2 rounded">{t('itemMenu')}</button>
            <div className='text-center'>
                <p className={noclip ? 'text-green-400' : 'text-red-400'}>{t('flyNoclip')}: {noclip ? t('on') : t('off')}</p>
                <p className={invisible ? 'text-green-400' : 'text-red-400'}>{t('invisibility')}: {invisible ? t('on') : t('off')}</p>
            </div>
            
            <div>
                 <h4 className="font-bold">{t('worldControls')}</h4>
                 <div className="grid grid-cols-2 gap-2 mt-1">
                    <button onClick={() => handleClick(() => { setDay(d => d + 1); setTimeInCycle(0); setIsNight(false); })} className={`bg-gray-600 hover:bg-gray-700 p-1 rounded`}>{t('skipDay')}</button>
                    <button onClick={() => handleClick(() => setIsNight(n => !n))} className={`bg-gray-600 hover:bg-gray-700 p-1 rounded`}>{t('toggleDayNight')}</button>
                    <button onClick={() => handleClick(toggleBloodMoon)} className={`${isBloodMoon ? 'bg-red-800 hover:bg-red-900' : 'bg-gray-600 hover:bg-gray-700'} p-1 rounded`}>{t('bloodMoon')}</button>
                    <button onClick={() => handleClick(() => {setIsRaining(!isRaining)})} className={`${isRaining ? 'bg-blue-800 hover:bg-blue-900' : 'bg-gray-600 hover:bg-gray-700'} p-1 rounded`}>{t('rain')}</button>
                 </div>
            </div>
            <div>
                <h4 className="font-bold">{t('playerCheats')}</h4>
                <div className="grid grid-cols-3 gap-1 mt-1">
                    <button onClick={() => handleClick(() => setPlayer(p => ({...p, hp: p.maxHp})))} className="bg-green-700 hover:bg-green-800 p-1 rounded">{t('heal')}</button>
                    <button onClick={() => handleClick(() => setPlayer(p => ({...p, stamina: p.maxStamina, energy: p.maxEnergy})))} className="bg-blue-700 hover:bg-blue-800 p-1 rounded">{t('maxStats')}</button>
                    <button onClick={() => handleClick(() => setPlayer(p => ({...p, money: p.money + 100})))} className="bg-yellow-600 hover:bg-yellow-700 p-1 rounded">{t('giveMoney')}</button>
                    <button onClick={() => handleClick(() => setPlayer(p => ({...p, ammo: p.ammo + 50})))} className="bg-yellow-700 hover:bg-yellow-800 p-1 rounded">{t('giveAmmo')}</button>
                    <button onClick={() => handleClick(() => setPlayer(p => ({...p, inventory: Array.from({ length: INVENTORY_SLOTS }, () => ({ item: null }))}))) } className="bg-red-800 hover:bg-red-900 p-1 rounded col-span-2">{t('clearInv')}</button>
                </div>
            </div>
             <div>
                <h4 className="font-bold">{t('entityManagement')}</h4>
                 <button onClick={() => handleClick(() => setZombies([]))} className="w-full bg-red-800 hover:bg-red-900 p-1 rounded mt-1">{t('killZombies')}</button>
                <div className="grid grid-cols-2 gap-2 mt-2">
                    <button onClick={() => handleClick(() => spawnZombie(ZombieType.NORMAL))} className="bg-green-700 hover:bg-green-800 p-1 rounded">{t('spawn')} {t('normal')}</button>
                    <button onClick={() => handleClick(() => spawnZombie(ZombieType.BOSS))} className="bg-red-800 hover:bg-red-900 p-1 rounded">{t('spawn')} {t('boss')}</button>
                    <button onClick={() => handleClick(() => spawnAnimal(AnimalType.PIG))} className="bg-pink-500 hover:bg-pink-600 p-1 rounded">{t('spawn')} {t('pig')}</button>
                    <button onClick={() => handleClick(() => spawnAnimal(AnimalType.COW))} className="bg-gray-400 hover:bg-gray-500 p-1 rounded">{t('spawn')} {t('cow')}</button>
                    <button onClick={() => handleClick(() => spawnAnimal(AnimalType.CHICKEN))} className="bg-yellow-200 text-black hover:bg-yellow-300 p-1 rounded">{t('spawn')} {t('chicken')}</button>
                    <button onClick={() => handleClick(() => spawnAnimal(AnimalType.SHEEP))} className="bg-gray-300 text-black hover:bg-gray-400 p-1 rounded">{t('spawn')} {t('sheep')}</button>
                </div>
            </div>
             <div>
                <h4 className="font-bold">{t('teleport')}</h4>
                <div className="grid grid-cols-2 gap-2 mt-1">
                    <button onClick={() => handleClick(() => teleportPlayer({x:WORLD_WIDTH/2, y:WORLD_HEIGHT/2}))} className="bg-blue-600 hover:bg-blue-700 p-1 rounded">{t('center')}</button>
                    <button onClick={() => handleClick(() => teleportPlayer({x:100, y:100}))} className="bg-blue-600 hover:bg-blue-700 p-1 rounded">{t('border')}</button>
                </div>
                <div className="flex gap-2 mt-2">
                    <input type="number" value={tpX} onChange={e => setTpX(e.target.value)} className="w-1/2 bg-gray-900 p-1 rounded" placeholder="X" />
                    <input type="number" value={tpY} onChange={e => setTpY(e.target.value)} className="w-1/2 bg-gray-900 p-1 rounded" placeholder="Y" />
                </div>
                <button onClick={() => handleClick(() => teleportPlayer({x:parseInt(tpX), y:parseInt(tpY)}))} className="w-full bg-blue-600 hover:bg-blue-700 p-1 rounded mt-2">{t('go')}</button>
            </div>
        </div>
    );
};

const CreativeInventoryPanel: React.FC<{ setGameState: (state: GameState) => void; giveCreativeItem: (item: Item) => void; t: (key: string) => string; language: Language }> = ({ setGameState, giveCreativeItem, t, language }) => {
    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center p-4">
            <h2 className="text-4xl font-bold mb-4">{t('inventory')}</h2>
            <div className="w-full max-w-4xl h-[70vh] bg-gray-800 rounded-lg p-4 overflow-y-auto">
                <div className="grid grid-cols-8 gap-2">
                    {CREATIVE_ITEMS.map(item => (
                        <div key={item.id} title={getItemName(item, language)} onClick={() => giveCreativeItem(item)}
                            className="w-20 h-20 bg-gray-700 hover:bg-gray-600 rounded flex flex-col items-center justify-center p-1 cursor-pointer">
                            <span className="text-xs text-center truncate w-full">{getItemName(item, language)}</span>
                        </div>
                    ))}
                </div>
            </div>
            <button onClick={() => { playSound(SOUNDS.UI_CLICK); setGameState(GameState.PLAYING); }} className="mt-4 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')} (Q/Esc)</button>
        </div>
    );
};

const ItemTooltip: React.FC<{item: Item, language: Language, t: (key: string) => string}> = ({item, language, t}) => {
    if (!item.enchantments || item.enchantments.length === 0) return null;

    return (
        <div className="absolute left-full ml-2 w-max p-2 bg-black bg-opacity-80 rounded-lg border border-gray-600 z-50 pointer-events-none">
            <p className={`font-bold text-lg ${item.enchantments && item.enchantments.length > 0 ? 'text-purple-400' : ''}`}>{getItemName(item, language)}</p>
            <div className="text-sm text-purple-300">
                {item.enchantments.map((ench, index) => (
                    <p key={index}>{language === Language.PT ? ENCHANTMENT_DATA[ench.type].name_pt : ENCHANTMENT_DATA[ench.type].name_en} {ench.level > 1 ? ench.level : ''}</p>
                ))}
            </div>
        </div>
    )
}

const InventoryPanel: React.FC<{
    player: Player;
    updatePlayerInventory: (inventory: InventorySlot[], equipment: { weapon: Tool | null, armor: Armor | null, tool: Tool | null, offHand: InventorySlot }, craftingGrid: InventorySlot[], craftingOutput: InventorySlot) => void;
    setGameState: (state: GameState) => void;
    mousePos: { x: number; y: number };
    t: (key: string) => string;
    language: Language;
}> = ({ player, updatePlayerInventory, setGameState, mousePos, t, language }) => {
    type DragSource = { type: 'inventory', index: number } | { type: 'weapon' } | { type: 'armor' } | { type: 'tool' } | { type: 'offHand' } | {type: 'crafting', index: number} | {type: 'output'};
    const [draggedItem, setDraggedItem] = useState<{ item: Item, source: DragSource | 'split' } | null>(null);
    const [hoveredItem, setHoveredItem] = useState<Item | null>(null);
    const itemRef = React.useRef<HTMLDivElement>(null);


    const handleDragStart = (item: Item, source: DragSource) => (e: React.MouseEvent) => {
        e.preventDefault();
        if (e.button === 0) {
            setDraggedItem({ item, source });
        }
    };
    
    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== 'e' || !itemRef.current) return;
            const hoveredElement = document.querySelector(".hovered-slot");
            if (!hoveredElement) return;

            const type = hoveredElement.getAttribute('data-type');
            const indexStr = hoveredElement.getAttribute('data-index');
            if(!type || !indexStr) return;

            const index = parseInt(indexStr);
            let item: Item | null = null;
            let source: DragSource | null = null;
            
            if (type === 'inventory') {
                item = player.inventory[index].item;
                source = { type: 'inventory', index };
            } else if (type === 'crafting') {
                item = player.craftingGrid[index].item;
                source = { type: 'crafting', index };
            }

            if (item && source && item.stackable && item.quantity > 1) {
                const half = Math.ceil(item.quantity / 2);
                const newOriginalQuantity = Math.floor(item.quantity / 2);
                
                const newInventory = [...player.inventory];
                const newCraftingGrid = [...player.craftingGrid];

                const updatedItem = { ...item, quantity: newOriginalQuantity };

                if (source.type === 'inventory') {
                    newInventory[source.index] = { item: updatedItem.quantity > 0 ? updatedItem : null };
                } else if (source.type === 'crafting') {
                     newCraftingGrid[source.index] = { item: updatedItem.quantity > 0 ? updatedItem : null };
                }
                
                setDraggedItem({ item: { ...item, quantity: half }, source: 'split' });
                updatePlayerInventory(newInventory, { weapon: player.weapon, armor: player.armor, tool: player.tool, offHand: player.offHand }, newCraftingGrid, player.craftingOutput);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [player, updatePlayerInventory]);
    
    const takeCrafted = () => {
        if (!player.craftingOutput.item || draggedItem) return;
        
        let newInventory = [...player.inventory];
        let quantityLeft = player.craftingOutput.item.quantity;
        const itemToTake = player.craftingOutput.item;
        
         if (itemToTake.stackable) {
            for (let i = 0; i < newInventory.length; i++) {
                const slot = newInventory[i];
                 if(slot.item && slot.item.id === itemToTake.id && slot.item.quantity < itemToTake.maxStack) {
                     const canAdd = itemToTake.maxStack - slot.item.quantity;
                     const toAdd = Math.min(quantityLeft, canAdd);
                     slot.item.quantity += toAdd;
                     quantityLeft -= toAdd;
                 }
                 if(quantityLeft <= 0) break;
            }
        }
        if (quantityLeft > 0) {
            for (let i = 0; i < newInventory.length; i++) {
                 if (!newInventory[i].item) {
                    newInventory[i] = { item: {...itemToTake, quantity: quantityLeft } };
                    quantityLeft = 0;
                    break;
                }
            }
        }
        
        if (quantityLeft === 0) {
             playSound(SOUNDS.CRAFT_SUCCESS);
            const newCraftingGrid = player.craftingGrid.map(slot => {
                if(slot.item) {
                    const newQty = slot.item.quantity - 1;
                    return newQty > 0 ? { item: {...slot.item, quantity: newQty} } : { item: null };
                }
                return { item: null };
            });
            updatePlayerInventory(newInventory, { weapon: player.weapon, armor: player.armor, tool: player.tool, offHand: player.offHand }, newCraftingGrid, { item: null });
        }
    };

    const handleDrop = (target: DragSource) => {
        if (!draggedItem) return;

        const newState = {
            inventory: player.inventory.map(slot => ({ ...slot, item: slot.item ? { ...slot.item } : null })),
            weapon: player.weapon ? { ...player.weapon } : null,
            armor: player.armor ? { ...player.armor } : null,
            tool: player.tool ? { ...player.tool } : null,
            offHand: { ...player.offHand, item: player.offHand.item ? { ...player.offHand.item } : null },
            craftingGrid: player.craftingGrid.map(slot => ({ ...slot, item: slot.item ? { ...slot.item } : null })),
            craftingOutput: { ...player.craftingOutput, item: player.craftingOutput.item ? {...player.craftingOutput.item} : null},
        };

        const getItem = (source: DragSource): InventorySlot => {
            if (source.type === 'inventory') return newState.inventory[source.index];
            if (source.type === 'crafting') return newState.craftingGrid[source.index];
            if (source.type === 'output') return newState.craftingOutput;
            if (source.type === 'offHand') return newState.offHand;
            return {item: newState[source.type]};
        };
        const setItem = (source: DragSource, slot: InventorySlot) => {
            if (source.type === 'inventory') newState.inventory[source.index] = slot;
            else if (source.type === 'crafting') newState.craftingGrid[source.index] = slot;
            else if (source.type === 'output') newState.craftingOutput = slot;
            else if (source.type === 'offHand') newState.offHand = slot;
            else newState[source.type] = slot.item as any;
        };

        // Handle dropping an item that was just split from a stack
        if (draggedItem.source === 'split') {
            const targetSlot = getItem(target);
            const itemToDrop = draggedItem.item;

            // Case 1: Target slot is empty, place the item.
            if (!targetSlot.item) {
                targetSlot.item = itemToDrop;
                setItem(target, targetSlot);
            }
            // Case 2: Target has the same item, stack it.
            else if (targetSlot.item.id === itemToDrop.id && targetSlot.item.stackable) {
                const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
                const toAdd = Math.min(itemToDrop.quantity, canAdd);
                targetSlot.item.quantity += toAdd;
                
                const remaining = itemToDrop.quantity - toAdd;
                if (remaining > 0) {
                    // If there's a remainder, try to return it to inventory.
                    const itemToReturn = { ...itemToDrop, quantity: remaining };
                    let returned = false;
                    for (let i = 0; i < newState.inventory.length; i++) {
                        if (!newState.inventory[i].item) {
                            newState.inventory[i].item = itemToReturn;
                            returned = true;
                            break;
                        }
                    }
                    if(!returned) console.log("Inventory full, could not return remainder of split stack.");
                }
            }
            // Case 3: Target has a different item, drop fails. Return the split item to inventory.
            else {
                 let itemToReturn = itemToDrop;
                 let returned = false;
                 // Try to stack with existing items first
                 for (let i = 0; i < newState.inventory.length; i++) {
                    const slot = newState.inventory[i];
                     if (slot.item && slot.item.id === itemToReturn.id && slot.item.quantity < itemToReturn.maxStack) {
                        const canAdd = itemToReturn.maxStack - slot.item.quantity;
                        const toAdd = Math.min(itemToReturn.quantity, canAdd);
                        slot.item.quantity += toAdd;
                        itemToReturn.quantity -= toAdd;
                        if (itemToReturn.quantity <= 0) {
                            returned = true;
                            break;
                        }
                    }
                 }
                 if(itemToReturn.quantity > 0) {
                     for (let i = 0; i < newState.inventory.length; i++) {
                         if (!newState.inventory[i].item) {
                             newState.inventory[i].item = itemToReturn;
                             returned = true;
                             break;
                         }
                     }
                 }
                 if(!returned) console.log("Inventory full, could not return undroppable split stack.");
            }
            
            updatePlayerInventory(newState.inventory, { weapon: newState.weapon, armor: newState.armor, tool: newState.tool, offHand: newState.offHand }, newState.craftingGrid, newState.craftingOutput);
            setDraggedItem(null);
            return; // Exit early
        }

        if (target.type === 'offHand') {
            const item = draggedItem.item;
            if (item.type !== 'shield' && item.type !== 'light_source' && item.type !== 'totem') {
                setDraggedItem(null); // Cancel drop
                return;
            }
        }
        if (draggedItem.source.type === 'offHand') {
            const targetSlot = getItem(target);
            if (targetSlot.item && targetSlot.item.type !== 'shield' && targetSlot.item.type !== 'light_source' && targetSlot.item.type !== 'totem') {
                 setDraggedItem(null); // Cancel drop
                 return;
            }
        }
        

        // Original logic for swapping items between two physical slots
        const sourceSlot = getItem(draggedItem.source);
        const targetSlot = getItem(target);

        if (sourceSlot.item?.id === targetSlot.item?.id && sourceSlot.item?.stackable && targetSlot.item) {
            const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
            const toAdd = Math.min(sourceSlot.item.quantity, canAdd);
            targetSlot.item.quantity += toAdd;
            sourceSlot.item.quantity -= toAdd;
            if (sourceSlot.item.quantity <= 0) sourceSlot.item = null;
        } else {
             const temp = sourceSlot.item;
             sourceSlot.item = targetSlot.item;
             targetSlot.item = temp;
        }
        
        setItem(draggedItem.source, sourceSlot);
        setItem(target, targetSlot);

        updatePlayerInventory(newState.inventory, { weapon: newState.weapon, armor: newState.armor, tool: newState.tool, offHand: newState.offHand }, newState.craftingGrid, newState.craftingOutput);
    };

    const handleMouseUp = (target: DragSource) => (e: React.MouseEvent) => {
        if(draggedItem) {
             e.preventDefault();
             handleDrop(target);
        }
        setDraggedItem(null);
    };
    
    const handleHover = (e: React.MouseEvent<HTMLDivElement>) => {
        document.querySelectorAll('.hovered-slot').forEach(el => el.classList.remove('hovered-slot'));
        e.currentTarget.classList.add('hovered-slot');
    }

    const renderSlot = (slot: InventorySlot, index: number, type: 'inventory' | 'crafting' | 'output') => (
        <div
            key={type+index}
            data-type={type}
            data-index={index}
            className={`w-16 h-16 bg-gray-700 border-2 border-gray-600 rounded flex items-center justify-center relative select-none group`}
            onMouseUp={handleMouseUp({ type, index })}
            onClick={type === 'output' ? takeCrafted : undefined}
            onMouseEnter={(e) => { handleHover(e); setHoveredItem(slot.item); }}
            onMouseLeave={() => setHoveredItem(null)}
        >
            {slot.item && (
                <>
                    <div
                        className="w-full h-full flex flex-col items-center justify-center cursor-grab"
                        onMouseDown={handleDragStart(slot.item, { type, index })}
                    >
                        <span className={`text-xs text-center truncate w-full ${slot.item.enchantments && slot.item.enchantments.length > 0 ? 'text-purple-400' : ''}`}>{getItemName(slot.item, language)}</span>
                        <span className="text-lg font-bold">{slot.item.quantity}</span>
                    </div>
                    {slot.item.durability !== undefined && slot.item.maxDurability !== undefined && (
                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-10/12 h-1.5 bg-gray-900 rounded-full">
                            <div
                                className={`h-full rounded-full ${getDurabilityColor(slot.item.durability, slot.item.maxDurability)}`}
                                style={{ width: `${(slot.item.durability / slot.item.maxDurability) * 100}%` }}
                            ></div>
                        </div>
                    )}
                    <div className="hidden group-hover:block">
                        <ItemTooltip item={slot.item} language={language} t={t} />
                    </div>
                </>
            )}
        </div>
    );
    
    const renderEquipmentSlot = (item: Item | null, type: 'weapon' | 'armor' | 'tool' | 'offHand', placeholder: string) => (
      <div
        key={type}
        className="w-20 h-20 bg-gray-700 border-2 border-dashed border-gray-500 rounded flex items-center justify-center relative select-none group"
        onMouseUp={handleMouseUp({ type })}
        onMouseEnter={() => setHoveredItem(item)}
        onMouseLeave={() => setHoveredItem(null)}
      >
        {item ? (
          <>
            <div
              className="w-full h-full flex flex-col items-center justify-center cursor-grab"
              onMouseDown={handleDragStart(item, { type })}
            >
              <span className={`text-xs text-center truncate w-full ${item.enchantments && item.enchantments.length > 0 ? 'text-purple-400' : ''}`}>{getItemName(item, language)}</span>
            </div>
             {item.durability !== undefined && item.maxDurability !== undefined && (
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-10/12 h-1.5 bg-gray-900 rounded-full">
                    <div
                        className={`h-full rounded-full ${getDurabilityColor(item.durability, item.maxDurability)}`}
                        style={{ width: `${(item.durability / item.maxDurability) * 100}%` }}
                    ></div>
                </div>
            )}
            <div className="hidden group-hover:block">
               {item && <ItemTooltip item={item} language={language} t={t} />}
            </div>
          </>
        ) : (
          <span className="text-gray-400 text-sm">{placeholder}</span>
        )}
      </div>
    );

    return (
        <div ref={itemRef} className="absolute inset-0 bg-gray-900 bg-opacity-80 flex items-center justify-center" onMouseUp={() => setDraggedItem(null)}>
             <div className="flex gap-8 p-4 bg-gray-800 rounded-lg border-2 border-gray-600">
                <div className="flex flex-col gap-4">
                    {renderEquipmentSlot(player.weapon, 'weapon', t('weapon'))}
                    {renderEquipmentSlot(player.armor, 'armor', t('armor'))}
                    {renderEquipmentSlot(player.tool, 'tool', t('tool'))}
                    {renderEquipmentSlot(player.offHand.item, 'offHand', t('offHand'))}
                </div>
                <div className="text-center">
                     <h2 className="text-2xl mb-2">{t('inventory')}</h2>
                    <div className="grid grid-cols-5 gap-2">
                        {player.inventory.map((slot, index) => renderSlot(slot, index, 'inventory'))}
                    </div>
                </div>
                <div className="text-center">
                    <h2 className="text-xl mb-2">{t('crafting')}</h2>
                    <div className="grid grid-cols-2 gap-2">
                         {player.craftingGrid.map((slot, index) => renderSlot(slot, index, 'crafting'))}
                    </div>
                    <div className="mt-4 flex justify-center items-center">
                        <span className="text-2xl mr-2">→</span>
                        {renderSlot(player.craftingOutput, 0, 'output')}
                    </div>
                </div>
            </div>
             {draggedItem && (
                <div className="fixed pointer-events-none top-0 left-0" style={{ transform: `translate(${mousePos.x - 32}px, ${mousePos.y-32}px)` }}>
                    <div className="w-16 h-16 bg-gray-600 border-2 border-yellow-400 rounded flex flex-col items-center justify-center opacity-75">
                         <span className={`text-xs text-center truncate w-full ${draggedItem.item.enchantments && draggedItem.item.enchantments.length > 0 ? 'text-purple-400' : ''}`}>{getItemName(draggedItem.item, language)}</span>
                        <span className="text-lg font-bold">{draggedItem.item.quantity}</span>
                    </div>
                </div>
            )}
        </div>
    );
};

const ChestPanel: React.FC<{
    player: Player;
    activeChest: Building;
    updatePlayerAndChestInventories: (playerInv: InventorySlot[], chestId: string, chestInv: InventorySlot[]) => void;
    setGameState: (state: GameState) => void;
    mousePos: { x: number; y: number };
    t: (key: string) => string;
    language: Language;
}> = ({ player, activeChest, updatePlayerAndChestInventories, setGameState, mousePos, t, language }) => {
    type DragSource = { type: 'inventory', index: number } | { type: 'chest', index: number };
    const [draggedItem, setDraggedItem] = useState<{ item: Item, source: DragSource } | null>(null);

    const handleDragStart = (item: Item, source: DragSource) => (e: React.MouseEvent) => {
        e.preventDefault();
        if (e.button === 0) {
            setDraggedItem({ item, source });
        }
    };

    const handleDrop = (target: DragSource) => {
        if (!draggedItem) return;

        let newPlayerInv = player.inventory.map(slot => ({...slot, item: slot.item ? {...slot.item} : null}));
        let newChestInv = (activeChest.inventory || []).map(slot => ({...slot, item: slot.item ? {...slot.item} : null}));

        const getSlot = (source: DragSource) => source.type === 'inventory' ? newPlayerInv[source.index] : newChestInv[source.index];
        const setSlot = (source: DragSource, slot: InventorySlot) => {
             if(source.type === 'inventory') newPlayerInv[source.index] = slot;
             else newChestInv[source.index] = slot;
        }

        const sourceSlot = getSlot(draggedItem.source);
        const targetSlot = getSlot(target);

        if (sourceSlot.item && sourceSlot.item.id === targetSlot.item?.id && sourceSlot.item.stackable && targetSlot.item.quantity < targetSlot.item.maxStack) {
             const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
             const toAdd = Math.min(sourceSlot.item.quantity, canAdd);
             targetSlot.item.quantity += toAdd;
             sourceSlot.item.quantity -= toAdd;
             if(sourceSlot.item.quantity <= 0) {
                sourceSlot.item = null;
             }
        } else {
             const temp = sourceSlot.item;
             sourceSlot.item = targetSlot.item;
             targetSlot.item = temp;
        }
        
        setSlot(draggedItem.source, sourceSlot);
        setSlot(target, targetSlot);

        updatePlayerAndChestInventories(newPlayerInv, activeChest.id, newChestInv);
    };

     const handleMouseUp = (target: DragSource) => (e: React.MouseEvent) => {
        if(draggedItem) {
             e.preventDefault();
             handleDrop(target);
        }
        setDraggedItem(null);
    };

    const renderSlot = (slot: InventorySlot, index: number, type: 'inventory' | 'chest') => (
        <div
            key={`${type}-${index}`}
            className={`w-16 h-16 bg-gray-700 border-2 rounded flex items-center justify-center relative select-none ${type === 'chest' ? 'border-yellow-700' : 'border-gray-600'}`}
            onMouseUp={handleMouseUp({ type, index })}
        >
            {slot.item && (
                 <>
                    <div className="w-full h-full flex flex-col items-center justify-center cursor-grab" onMouseDown={handleDragStart(slot.item, { type, index })}>
                        <span className="text-xs text-center truncate w-full">{getItemName(slot.item, language)}</span>
                        <span className="text-lg font-bold">{slot.item.quantity}</span>
                    </div>
                    {slot.item.durability !== undefined && slot.item.maxDurability !== undefined && (
                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-10/12 h-1.5 bg-gray-900 rounded-full">
                            <div
                                className={`h-full rounded-full ${getDurabilityColor(slot.item.durability, slot.item.maxDurability)}`}
                                style={{ width: `${(slot.item.durability / slot.item.maxDurability) * 100}%` }}
                            ></div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
    
    return (
         <div className="absolute inset-0 bg-gray-900 bg-opacity-90 flex flex-col items-center justify-center text-white" onMouseUp={() => setDraggedItem(null)}>
             <h2 className="text-3xl mb-4">{t('chest')}</h2>
             <div className="flex gap-8 p-6 bg-gray-800 rounded-lg border-2 border-yellow-700">
                <div className="text-center">
                    <h3 className="text-xl mb-2">{t('chest')}</h3>
                    <div className="grid grid-cols-4 gap-2">
                         {(activeChest.inventory || []).map((slot, index) => renderSlot(slot, index, 'chest'))}
                    </div>
                </div>
                 <div className="text-center">
                    <h3 className="text-xl mb-2">{t('inventory')}</h3>
                    <div className="grid grid-cols-5 gap-2">
                        {player.inventory.map((slot, index) => renderSlot(slot, index, 'inventory'))}
                    </div>
                </div>
             </div>
             {draggedItem && (
                <div className="fixed pointer-events-none top-0 left-0" style={{ transform: `translate(${mousePos.x - 32}px, ${mousePos.y-32}px)` }}>
                    <div className="w-16 h-16 bg-gray-600 border-2 border-yellow-400 rounded flex flex-col items-center justify-center opacity-75">
                         <span className="text-xs text-center truncate w-full">{getItemName(draggedItem.item, language)}</span>
                        <span className="text-lg font-bold">{draggedItem.item.quantity}</span>
                    </div>
                </div>
            )}
            <button onClick={() => { playSound(SOUNDS.CHEST_CLOSE); setGameState(GameState.PLAYING); }} className="mt-8 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')} (Q/Esc)</button>
         </div>
    );
};

const FurnacePanel: React.FC<{
    player: Player;
    activeFurnace: Building;
    updatePlayerAndFurnaceInventories: (playerInv: InventorySlot[], furnaceId: string, furnaceInv: InventorySlot[]) => void;
    setGameState: (state: GameState) => void;
    mousePos: { x: number; y: number };
    t: (key: string) => string;
    language: Language;
}> = ({ player, activeFurnace, updatePlayerAndFurnaceInventories, setGameState, mousePos, t, language }) => {
    // Similar implementation to ChestPanel but with 3 slots for furnace
    // Simplifying for brevity, treating it as drag-drop between inventory and furnace slots
    type DragSource = { type: 'inventory', index: number } | { type: 'furnace', index: number };
    const [draggedItem, setDraggedItem] = useState<{ item: Item, source: DragSource } | null>(null);

    const handleDragStart = (item: Item, source: DragSource) => (e: React.MouseEvent) => {
        e.preventDefault();
        if (e.button === 0) setDraggedItem({ item, source });
    };

    const handleDrop = (target: DragSource) => {
        if (!draggedItem) return;
        let newPlayerInv = [...player.inventory];
        let newFurnaceInv = [...(activeFurnace.inventory || [])];
        const getSlot = (s: DragSource) => s.type === 'inventory' ? newPlayerInv[s.index] : newFurnaceInv[s.index];
        const setSlot = (s: DragSource, slot: InventorySlot) => {
            if (s.type === 'inventory') newPlayerInv[s.index] = slot;
            else newFurnaceInv[s.index] = slot;
        }
        const sourceSlot = { ...getSlot(draggedItem.source) };
        const targetSlot = { ...getSlot(target) };

        // Swap or Stack
        if (sourceSlot.item && targetSlot.item && sourceSlot.item.id === targetSlot.item.id && sourceSlot.item.stackable) {
            const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
            const toAdd = Math.min(sourceSlot.item.quantity, canAdd);
            targetSlot.item.quantity += toAdd;
            sourceSlot.item.quantity -= toAdd;
            if (sourceSlot.item.quantity <= 0) sourceSlot.item = null;
        } else {
            const temp = sourceSlot.item;
            sourceSlot.item = targetSlot.item;
            targetSlot.item = temp;
        }
        setSlot(draggedItem.source, sourceSlot);
        setSlot(target, targetSlot);
        updatePlayerAndFurnaceInventories(newPlayerInv, activeFurnace.id, newFurnaceInv);
    };
    
    const handleMouseUp = (target: DragSource) => (e: React.MouseEvent) => {
        if (draggedItem) {
            e.preventDefault();
            handleDrop(target);
        }
        setDraggedItem(null);
    };

    const renderSlot = (slot: InventorySlot, index: number, type: 'inventory' | 'furnace', label?: string) => (
        <div key={`${type}-${index}`} className="flex flex-col items-center">
            {label && <span className="text-xs mb-1">{label}</span>}
            <div
                className={`w-16 h-16 bg-gray-700 border-2 rounded flex items-center justify-center relative select-none ${type === 'furnace' ? 'border-red-500' : 'border-gray-600'}`}
                onMouseUp={handleMouseUp({ type, index })}
            >
                 {slot.item && (
                    <div className="w-full h-full flex flex-col items-center justify-center cursor-grab" onMouseDown={handleDragStart(slot.item, { type, index })}>
                        <span className="text-xs text-center truncate w-full">{getItemName(slot.item, language)}</span>
                        <span className="text-lg font-bold">{slot.item.quantity}</span>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-90 flex flex-col items-center justify-center text-white" onMouseUp={() => setDraggedItem(null)}>
             <h2 className="text-3xl mb-4">{t('furnace')}</h2>
             <div className="flex gap-8 p-6 bg-gray-800 rounded-lg border-2 border-red-700">
                <div className="flex flex-col gap-4 items-center justify-center">
                    {renderSlot(activeFurnace.inventory![0], 0, 'furnace', t('input'))}
                    <div className="text-red-500 text-2xl">🔥 {(activeFurnace.fuelLeft && activeFurnace.fuelLeft > 0) ? Math.ceil(activeFurnace.fuelLeft / 1000) : 0}s</div>
                    {renderSlot(activeFurnace.inventory![1], 1, 'furnace', t('fuel'))}
                </div>
                <div className="flex items-center justify-center">
                    <span className="text-4xl">→</span>
                </div>
                 <div className="flex flex-col items-center justify-center">
                    {renderSlot(activeFurnace.inventory![2], 2, 'furnace', t('output'))}
                </div>
                 <div className="text-center ml-4 border-l pl-4 border-gray-600">
                    <h3 className="text-xl mb-2">{t('inventory')}</h3>
                    <div className="grid grid-cols-4 gap-2">
                        {player.inventory.slice(0, 16).map((slot, index) => renderSlot(slot, index, 'inventory'))}
                    </div>
                </div>
             </div>
             {draggedItem && (
                <div className="fixed pointer-events-none top-0 left-0" style={{ transform: `translate(${mousePos.x - 32}px, ${mousePos.y-32}px)` }}>
                    <div className="w-16 h-16 bg-gray-600 border-2 border-yellow-400 rounded flex flex-col items-center justify-center opacity-75">
                         <span className="text-xs text-center truncate w-full">{getItemName(draggedItem.item, language)}</span>
                        <span className="text-lg font-bold">{draggedItem.item.quantity}</span>
                    </div>
                </div>
            )}
            <button onClick={() => setGameState(GameState.PLAYING)} className="mt-8 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    );
};

const EnchantingPanel: React.FC<{
    player: Player;
    activeEnchantingTable: Building;
    updatePlayerAndEnchantingSlots: (playerInv: InventorySlot[], enchantingSlots: InventorySlot[]) => void;
    enchantmentOptions: EnchantmentOption[];
    setEnchantmentOptions: React.Dispatch<React.SetStateAction<EnchantmentOption[]>>;
    handleEnchant: (enchantment: ItemEnchantment) => void;
    setGameState: (state: GameState) => void;
    mousePos: { x: number; y: number };
    t: (key: string) => string;
    language: Language;
}> = ({ player, activeEnchantingTable, updatePlayerAndEnchantingSlots, enchantmentOptions, setEnchantmentOptions, handleEnchant, setGameState, mousePos, t, language }) => {
     type DragSource = { type: 'inventory', index: number } | { type: 'enchanting', index: number };
     const [draggedItem, setDraggedItem] = useState<{ item: Item, source: DragSource } | null>(null);

     // Check slots to generate options
     useEffect(() => {
         const itemSlot = player.enchantingSlots[0];
         const crystalSlot = player.enchantingSlots[1];
         
         if (itemSlot.item && crystalSlot.item && crystalSlot.item.id === 'ruby_crystal' && crystalSlot.item.quantity > 0) {
             // Generate random options if item can be enchanted
             // For simplicity, we just generate based on item type
             const availableEnchants: EnchantmentOption[] = [];
             Object.entries(ENCHANTMENT_DATA).forEach(([type, data]) => {
                 let applicable = false;
                 if (data.applicableTo.includes('any')) applicable = true;
                 else if (itemSlot.item!.toolType && data.applicableTo.includes(itemSlot.item!.toolType as any)) applicable = true;
                 else if (itemSlot.item!.type === 'armor' && data.applicableTo.includes('armor')) applicable = true;
                 
                 if (applicable) {
                     const currentLevel = itemSlot.item!.enchantments?.find(e => e.type === type)?.level || 0;
                     if (currentLevel < data.maxLevel) {
                         availableEnchants.push({
                             enchantment: { type: type as Enchantment, level: currentLevel + 1 },
                             description: `${language === Language.PT ? data.name_pt : data.name_en} ${currentLevel + 1}`
                         });
                     }
                 }
             });
             // Pick 3 random
             setEnchantmentOptions(availableEnchants.sort(() => 0.5 - Math.random()).slice(0, 3));
         } else {
             setEnchantmentOptions([]);
         }
     }, [player.enchantingSlots, language, setEnchantmentOptions]);

    const handleDragStart = (item: Item, source: DragSource) => (e: React.MouseEvent) => {
        e.preventDefault();
        if (e.button === 0) setDraggedItem({ item, source });
    };

    const handleDrop = (target: DragSource) => {
        if (!draggedItem) return;
        let newPlayerInv = [...player.inventory];
        let newEnchSlots = [...player.enchantingSlots];
        const getSlot = (s: DragSource) => s.type === 'inventory' ? newPlayerInv[s.index] : newEnchSlots[s.index];
        const setSlot = (s: DragSource, slot: InventorySlot) => {
            if (s.type === 'inventory') newPlayerInv[s.index] = slot;
            else newEnchSlots[s.index] = slot;
        }
        const sourceSlot = { ...getSlot(draggedItem.source) };
        const targetSlot = { ...getSlot(target) };

        if (sourceSlot.item && targetSlot.item && sourceSlot.item.id === targetSlot.item.id && sourceSlot.item.stackable) {
            const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
            const toAdd = Math.min(sourceSlot.item.quantity, canAdd);
            targetSlot.item.quantity += toAdd;
            sourceSlot.item.quantity -= toAdd;
            if (sourceSlot.item.quantity <= 0) sourceSlot.item = null;
        } else {
            const temp = sourceSlot.item;
            sourceSlot.item = targetSlot.item;
            targetSlot.item = temp;
        }
        setSlot(draggedItem.source, sourceSlot);
        setSlot(target, targetSlot);
        updatePlayerAndEnchantingSlots(newPlayerInv, newEnchSlots);
    };

    const handleMouseUp = (target: DragSource) => (e: React.MouseEvent) => {
        if (draggedItem) { e.preventDefault(); handleDrop(target); }
        setDraggedItem(null);
    };

    const renderSlot = (slot: InventorySlot, index: number, type: 'inventory' | 'enchanting', label?: string) => (
        <div key={`${type}-${index}`} className="flex flex-col items-center">
            {label && <span className="text-xs mb-1">{label}</span>}
            <div
                className={`w-16 h-16 bg-gray-700 border-2 rounded flex items-center justify-center relative select-none ${type === 'enchanting' ? 'border-purple-500' : 'border-gray-600'}`}
                onMouseUp={handleMouseUp({ type, index })}
            >
                 {slot.item && (
                    <div className="w-full h-full flex flex-col items-center justify-center cursor-grab" onMouseDown={handleDragStart(slot.item, { type, index })}>
                        <span className="text-xs text-center truncate w-full">{getItemName(slot.item, language)}</span>
                        <span className="text-lg font-bold">{slot.item.quantity}</span>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-90 flex flex-col items-center justify-center text-white" onMouseUp={() => setDraggedItem(null)}>
            <h2 className="text-3xl mb-4 text-purple-400">{t('enchantingTable')}</h2>
            <div className="flex gap-8 p-6 bg-gray-800 rounded-lg border-2 border-purple-700">
                <div className="flex flex-col gap-4 items-center">
                     <div className="flex gap-4">
                        {renderSlot(player.enchantingSlots[0], 0, 'enchanting', t('tool') + '/' + t('armor'))}
                        {renderSlot(player.enchantingSlots[1], 1, 'enchanting', 'Ruby Crystal')}
                     </div>
                     <div className="bg-gray-900 p-2 w-64 h-48 overflow-y-auto rounded border border-purple-500">
                         {enchantmentOptions.length === 0 ? <p className="text-gray-500 text-center mt-4">Place item and Ruby Crystal</p> : 
                            enchantmentOptions.map((opt, idx) => (
                                <button key={idx} onClick={() => handleEnchant(opt.enchantment)} className="w-full text-left p-2 hover:bg-purple-900 border-b border-gray-700">
                                    <span className="text-purple-300 font-bold">{opt.description}</span>
                                </button>
                            ))
                         }
                     </div>
                </div>
                <div className="text-center ml-4 border-l pl-4 border-gray-600">
                    <h3 className="text-xl mb-2">{t('inventory')}</h3>
                    <div className="grid grid-cols-4 gap-2">
                        {player.inventory.slice(0, 16).map((slot, index) => renderSlot(slot, index, 'inventory'))}
                    </div>
                </div>
            </div>
            {draggedItem && (
                <div className="fixed pointer-events-none top-0 left-0" style={{ transform: `translate(${mousePos.x - 32}px, ${mousePos.y-32}px)` }}>
                    <div className="w-16 h-16 bg-gray-600 border-2 border-yellow-400 rounded flex flex-col items-center justify-center opacity-75">
                         <span className="text-xs text-center truncate w-full">{getItemName(draggedItem.item, language)}</span>
                        <span className="text-lg font-bold">{draggedItem.item.quantity}</span>
                    </div>
                </div>
            )}
            <button onClick={() => setGameState(GameState.PLAYING)} className="mt-8 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    );
}

const VendorShop: React.FC<{
    player: Player;
    addToInventory: (item: Item, qty?: number) => boolean;
    setPlayer: React.Dispatch<React.SetStateAction<Player>>;
    setGameState: (state: GameState) => void;
    t: (key: string) => string;
    language: Language;
}> = ({ player, addToInventory, setPlayer, setGameState, t, language }) => {
    const handleBuy = (itemId: string) => {
        const item = ITEMS[itemId];
        const price = VENDOR_ITEMS[itemId].price;
        const discount = player.discountEffect ? player.discountEffect.factor : 1;
        const finalPrice = Math.floor(price * discount);

        if (player.money >= finalPrice) {
            if (addToInventory(item)) {
                setPlayer(p => ({ ...p, money: p.money - finalPrice }));
                playSound(SOUNDS.BUY_ITEM);
            }
        }
    };

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center text-white p-4">
            <h2 className="text-4xl mb-6 text-yellow-500">{t('shop')}</h2>
            <div className="text-xl mb-4">{t('yourCoins')}: <span className="text-yellow-400 font-bold">{player.money}</span></div>
            <div className="grid grid-cols-4 gap-4 overflow-y-auto max-h-[60vh] p-4 bg-gray-800 rounded">
                {Object.entries(VENDOR_ITEMS).map(([itemId, data]) => {
                    const item = ITEMS[itemId];
                    const discount = player.discountEffect ? player.discountEffect.factor : 1;
                    const finalPrice = Math.floor(data.price * discount);
                    return (
                        <div key={itemId} className="bg-gray-700 p-2 rounded flex flex-col items-center">
                            <span className="font-bold">{getItemName(item, language)}</span>
                            <span className="text-yellow-300">{finalPrice} Coins</span>
                             {player.discountEffect && <span className="text-xs text-green-400 line-through">{data.price}</span>}
                            <button onClick={() => handleBuy(itemId)} className="mt-2 bg-green-600 hover:bg-green-700 px-3 py-1 rounded">
                                {t('buy')}
                            </button>
                        </div>
                    );
                })}
            </div>
            <button onClick={() => setGameState(GameState.PLAYING)} className="mt-6 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    );
};

const PortalUI: React.FC<{
    player: Player;
    activePortal: Portal;
    updatePlayerAndPortalInventories: (p: InventorySlot[], pid: string, pi: InventorySlot[]) => void;
    enterRubyDimension: () => void;
    setGameState: (state: GameState) => void;
    mousePos: {x: number, y: number};
    t: (key: string) => string;
    language: Language;
}> = ({ player, activePortal, updatePlayerAndPortalInventories, enterRubyDimension, setGameState, mousePos, t, language }) => {
    // Reusing drag logic structure
    type DragSource = { type: 'inventory', index: number } | { type: 'portal', index: number };
    const [draggedItem, setDraggedItem] = useState<{ item: Item, source: DragSource } | null>(null);

    const checkRequirements = () => {
        const portalItems: {[key: string]: number} = {};
        activePortal.inventory.forEach(slot => {
            if(slot.item) portalItems[slot.item.id] = (portalItems[slot.item.id] || 0) + slot.item.quantity;
        });
        
        for (const [reqId, reqQty] of Object.entries(PORTAL_REQUIREMENTS)) {
            if ((portalItems[reqId] || 0) < reqQty) return false;
        }
        return true;
    };

    const handleDragStart = (item: Item, source: DragSource) => (e: React.MouseEvent) => {
        e.preventDefault(); if (e.button === 0) setDraggedItem({ item, source });
    };
    
    const handleDrop = (target: DragSource) => {
        if (!draggedItem) return;
        let newPlayerInv = [...player.inventory];
        let newPortalInv = [...activePortal.inventory];
        const getSlot = (s: DragSource) => s.type === 'inventory' ? newPlayerInv[s.index] : newPortalInv[s.index];
        const setSlot = (s: DragSource, slot: InventorySlot) => {
             if(s.type === 'inventory') newPlayerInv[s.index] = slot;
             else newPortalInv[s.index] = slot;
        }
        const sourceSlot = { ...getSlot(draggedItem.source) };
        const targetSlot = { ...getSlot(target) };

        if (sourceSlot.item && targetSlot.item && sourceSlot.item.id === targetSlot.item.id && sourceSlot.item.stackable) {
            const canAdd = targetSlot.item.maxStack - targetSlot.item.quantity;
            const toAdd = Math.min(sourceSlot.item.quantity, canAdd);
            targetSlot.item.quantity += toAdd;
            sourceSlot.item.quantity -= toAdd;
            if (sourceSlot.item.quantity <= 0) sourceSlot.item = null;
        } else {
             const temp = sourceSlot.item;
             sourceSlot.item = targetSlot.item;
             targetSlot.item = temp;
        }
        setSlot(draggedItem.source, sourceSlot);
        setSlot(target, targetSlot);
        updatePlayerAndPortalInventories(newPlayerInv, activePortal.id, newPortalInv);
    };

    const handleMouseUp = (target: DragSource) => (e: React.MouseEvent) => {
        if (draggedItem) { e.preventDefault(); handleDrop(target); }
        setDraggedItem(null);
    };

    const renderSlot = (slot: InventorySlot, index: number, type: 'inventory' | 'portal') => (
        <div
            key={`${type}-${index}`}
            className={`w-16 h-16 bg-gray-700 border-2 rounded flex items-center justify-center relative select-none ${type === 'portal' ? 'border-purple-500' : 'border-gray-600'}`}
            onMouseUp={handleMouseUp({ type, index })}
        >
             {slot.item && (
                <div className="w-full h-full flex flex-col items-center justify-center cursor-grab" onMouseDown={handleDragStart(slot.item, { type, index })}>
                    <span className="text-xs text-center truncate w-full">{getItemName(slot.item, language)}</span>
                    <span className="text-lg font-bold">{slot.item.quantity}</span>
                </div>
            )}
        </div>
    );

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center text-white" onMouseUp={() => setDraggedItem(null)}>
            <h2 className="text-3xl mb-4 text-purple-400">Portal to Ruby Dimension</h2>
            <div className="mb-4 text-center">
                <p>Requirements:</p>
                <div className="flex gap-4 justify-center">
                    {Object.entries(PORTAL_REQUIREMENTS).map(([id, qty]) => (
                        <span key={id} className="text-sm bg-gray-800 p-1 rounded border border-gray-600">{getItemName(ITEMS[id], language)}: {qty}</span>
                    ))}
                </div>
            </div>
            <div className="flex gap-8 p-6 bg-gray-800 rounded-lg border-2 border-purple-700">
                 <div className="flex flex-col gap-2 items-center">
                    <h3 className="text-xl mb-2">{t('portalInventory')}</h3>
                     <div className="flex gap-2">
                        {activePortal.inventory.map((slot, index) => renderSlot(slot, index, 'portal'))}
                     </div>
                 </div>
                 <div className="text-center ml-4 border-l pl-4 border-gray-600">
                    <h3 className="text-xl mb-2">{t('inventory')}</h3>
                    <div className="grid grid-cols-4 gap-2">
                         {player.inventory.slice(0, 16).map((slot, index) => renderSlot(slot, index, 'inventory'))}
                    </div>
                 </div>
            </div>
            {checkRequirements() && (
                <button onClick={() => { playSound(SOUNDS.PORTAL_ACTIVATE); enterRubyDimension(); }} className="mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-8 rounded-lg animate-pulse text-xl">
                    {t('enterDimension')}
                </button>
            )}
             {draggedItem && (
                <div className="fixed pointer-events-none top-0 left-0" style={{ transform: `translate(${mousePos.x - 32}px, ${mousePos.y-32}px)` }}>
                    <div className="w-16 h-16 bg-gray-600 border-2 border-yellow-400 rounded flex flex-col items-center justify-center opacity-75">
                         <span className="text-xs text-center truncate w-full">{getItemName(draggedItem.item, language)}</span>
                        <span className="text-lg font-bold">{draggedItem.item.quantity}</span>
                    </div>
                </div>
            )}
            <button onClick={() => setGameState(GameState.PLAYING)} className="mt-8 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    );
};

const QuestUI: React.FC<{
    player: Player;
    setPlayer: React.Dispatch<React.SetStateAction<Player>>;
    setGameState: (state: GameState) => void;
    t: (key: string) => string;
    language: Language;
}> = ({ player, setPlayer, setGameState, t, language }) => {
    
    const activeQuest = player.activeQuest;

    const acceptQuest = (quest: Quest) => {
        setPlayer(p => ({ ...p, activeQuest: quest }));
        setGameState(GameState.PLAYING);
    };

    const completeQuest = () => {
        if (!activeQuest) return;
        const requiredItem = activeQuest.itemId;
        const requiredAmount = activeQuest.requiredAmount;
        
        const count = player.inventory.reduce((acc, slot) => slot.item?.id === requiredItem ? acc + slot.item.quantity : acc, 0);

        if (count >= requiredAmount) {
            // Remove items
            let remainingToRemove = requiredAmount;
            const newInventory = player.inventory.map(slot => {
                if (remainingToRemove > 0 && slot.item?.id === requiredItem) {
                    if (slot.item.quantity > remainingToRemove) {
                        slot.item.quantity -= remainingToRemove;
                        remainingToRemove = 0;
                    } else {
                        remainingToRemove -= slot.item.quantity;
                        slot.item = null;
                    }
                }
                return slot;
            });
            
            // Give Reward
            const reward = Math.floor(Math.random() * (activeQuest.rewardMax - activeQuest.rewardMin + 1)) + activeQuest.rewardMin;
            
            setPlayer(p => ({ ...p, inventory: newInventory, money: p.money + reward, activeQuest: null }));
            playSound(SOUNDS.QUEST_COMPLETE);
            setGameState(GameState.PLAYING);
        } else {
            console.log("Not enough items");
        }
    };

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center text-white p-4">
            <h2 className="text-3xl mb-6 text-yellow-500">{t('mission')}</h2>
            
            {activeQuest ? (
                <div className="bg-gray-800 p-6 rounded text-center">
                    <h3 className="text-xl font-bold mb-2">{language === Language.PT ? activeQuest.description_pt : activeQuest.description_en}</h3>
                    <p className="mb-4">{t('reward')}: {activeQuest.rewardMin}-{activeQuest.rewardMax} Coins</p>
                    <button onClick={completeQuest} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded">{t('completeQuest')}</button>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-4">
                    {QUEST_LIST.map(quest => (
                        <div key={quest.id} className="bg-gray-800 p-4 rounded hover:bg-gray-700 cursor-pointer" onClick={() => acceptQuest(quest)}>
                            <p className="font-bold">{language === Language.PT ? quest.description_pt : quest.description_en}</p>
                            <p className="text-sm text-yellow-300">{t('reward')}: {quest.rewardMin}-{quest.rewardMax}</p>
                        </div>
                    ))}
                </div>
            )}
             <button onClick={() => setGameState(GameState.PLAYING)} className="mt-8 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    );
};

const NamingPetUI: React.FC<{
    dog: Dog | null;
    handleNamePet: (id: string, name: string) => void;
    t: (key: string) => string;
}> = ({ dog, handleNamePet, t }) => {
    const [name, setName] = useState('');

    if (!dog) return null;

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-90 flex flex-col items-center justify-center text-white">
            <h2 className="text-2xl mb-4">{t('nameYourPet')}</h2>
            <input 
                type="text" 
                value={name} 
                onChange={e => setName(e.target.value)} 
                className="text-black p-2 rounded text-xl mb-4"
                maxLength={12}
                autoFocus
            />
            <button onClick={() => handleNamePet(dog.id, name || 'Dog')} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded">{t('namePet')}</button>
        </div>
    )
}


const GameUI: React.FC<GameUIProps> = (props) => {
    const { gameState, language, setLanguage, startNewGame, loadGame, saveExists } = props;
    const t = (key: string) => translations[language][key] || key;

    const renderUI = () => {
        switch (gameState) {
            case GameState.MENU:
                return <MainMenu onPlay={startNewGame} onContinue={loadGame} saveExists={saveExists} t={t} language={language} setLanguage={setLanguage} />;
            case GameState.PLAYING:
                return <HUD {...props} t={t} />;
            case GameState.CREATIVE_INVENTORY:
                return <CreativeInventoryPanel setGameState={props.setGameState} giveCreativeItem={props.giveCreativeItem} t={t} language={language} />;
            case GameState.INVENTORY:
                return <InventoryPanel player={props.player} updatePlayerInventory={props.updatePlayerInventory} setGameState={props.setGameState} mousePos={props.mousePos} t={t} language={language} />;
            case GameState.CHEST_UI:
                 if (!props.activeChest) return null;
                 return <ChestPanel player={props.player} activeChest={props.activeChest} updatePlayerAndChestInventories={props.updatePlayerAndChestInventories} setGameState={props.setGameState} mousePos={props.mousePos} t={t} language={language} />;
            case GameState.FURNACE:
                 if (!props.activeFurnace) return null;
                 return <FurnacePanel player={props.player} activeFurnace={props.activeFurnace} updatePlayerAndFurnaceInventories={props.updatePlayerAndFurnaceInventories} setGameState={props.setGameState} mousePos={props.mousePos} t={t} language={language} />;
            case GameState.ENCHANTING:
                 if (!props.activeEnchantingTable) return null;
                 return <EnchantingPanel player={props.player} activeEnchantingTable={props.activeEnchantingTable} updatePlayerAndEnchantingSlots={props.updatePlayerAndEnchantingSlots} enchantmentOptions={props.enchantmentOptions} setEnchantmentOptions={props.setEnchantmentOptions} handleEnchant={props.handleEnchant} setGameState={props.setGameState} mousePos={props.mousePos} t={t} language={language} />;
            case GameState.VENDOR_SHOP:
                 return <VendorShop player={props.player} addToInventory={props.addToInventory} setPlayer={props.setPlayer} setGameState={props.setGameState} t={t} language={language} />;
            case GameState.PORTAL_UI:
                 if (!props.activePortal) return null;
                 return <PortalUI player={props.player} activePortal={props.activePortal} updatePlayerAndPortalInventories={props.updatePlayerAndPortalInventories} enterRubyDimension={props.enterRubyDimension} setGameState={props.setGameState} mousePos={props.mousePos} t={t} language={language} />;
            case GameState.QUEST_UI:
                 return <QuestUI player={props.player} setPlayer={props.setPlayer} setGameState={props.setGameState} t={t} language={language} />;
            case GameState.NAMING_PET:
                 return <NamingPetUI dog={props.dogBeingNamed} handleNamePet={props.handleNamePet} t={t} />;
            case GameState.GAME_OVER:
                 return (
                    <div className="absolute inset-0 bg-red-900 bg-opacity-90 flex flex-col items-center justify-center text-white">
                        <h1 className="text-6xl font-bold mb-8">{t('youDied')}</h1>
                        <button onClick={startNewGame} className="bg-gray-200 hover:bg-white text-black font-bold py-4 px-8 rounded-lg text-2xl">{t('restart')}</button>
                    </div>
                 );
             case GameState.WORKBENCH: // Workbench reuses inventory panel logic but filters are implicitly handled by recipes availability in InventoryPanel which shows crafting grid always. 
                                       // Actually in this game design, "Workbench" just opens inventory with 2x2 grid? 
                                       // Wait, standard inventory has 2x2. Workbench usually has 3x3. But here `craftingGrid` is length 4 (2x2). 
                                       // The prompt implies `INVENTORY_CRAFTING_RECIPES` vs `CRAFTING_RECIPES` (which likely need a workbench but are auto-crafted in many similar simple games or via a list).
                                       // However, `InventoryPanel` handles crafting. Let's just show InventoryPanel for WORKBENCH state too for now, or a specific variant.
                                       // Looking at `handleCraft` usage in `App.tsx` (E key interaction), it seems we have a crafting list system for buildings/tools, separate from the 2x2 grid.
                                       // Let's implement a `CraftingMenu` for the Workbench if it's different.
                                       // But looking at `InventoryPanel`, it has a crafting grid.
                                       // Let's assume standard "Crafting" menu from previous context usually implies a list of craftable items.
                                       return <CraftingListPanel player={props.player} handleCraft={props.handleCraft} setGameState={props.setGameState} t={t} language={language} />;
            default:
                return null;
        }
    }

    return (
        <div className="absolute inset-0 pointer-events-none">
             <div className="pointer-events-auto">
                {renderUI()}
             </div>
             {/* Always show HUD in background if not in Menu/Game Over? No, usually obscured. But HUD component checks state. */}
             {props.creativeMode && props.gameState === GameState.PLAYING && (
                 <div className="pointer-events-auto">
                    <CreativePanel {...props} t={t} />
                 </div>
             )}
             
             {props.showSleepConfirm && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-800 p-6 rounded-lg text-center pointer-events-auto border-2 border-white">
                    <h3 className="text-2xl text-white mb-4">{t('skipNight')}</h3>
                    <div className="flex gap-4 justify-center">
                        <button onClick={props.skipNight} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded">{t('yes')}</button>
                        <button onClick={() => props.setShowSleepConfirm(false)} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded">{t('no')}</button>
                    </div>
                </div>
            )}
        </div>
    );
};

// Missing CraftingListPanel implementation
const CraftingListPanel: React.FC<{
    player: Player;
    handleCraft: (itemId: string) => void;
    setGameState: (state: GameState) => void;
    t: (key: string) => string;
    language: Language;
}> = ({ player, handleCraft, setGameState, t, language }) => {
    
    const canCraft = (itemId: string) => {
        const recipe = CRAFTING_RECIPES[itemId];
        if (!recipe) return false;
        
        // Count resources
        const counts: {[key: string]: number} = {};
        player.inventory.forEach(slot => {
            if(slot.item) counts[slot.item.id] = (counts[slot.item.id] || 0) + slot.item.quantity;
        });
        
        for(const [resId, reqQty] of Object.entries(recipe)) {
            if((counts[resId] || 0) < reqQty) return false;
        }
        return true;
    }

    return (
        <div className="absolute inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center p-4">
             <h2 className="text-4xl font-bold mb-4 text-white">{t('craftableItems')}</h2>
             <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 overflow-y-auto max-h-[70vh] w-full max-w-5xl">
                {Object.keys(CRAFTING_RECIPES).map(itemId => {
                    const item = ITEMS[itemId];
                    const craftable = canCraft(itemId);
                    return (
                        <div key={itemId} className={`bg-gray-800 p-4 rounded border-2 ${craftable ? 'border-green-500 cursor-pointer hover:bg-gray-700' : 'border-gray-600 opacity-60'}`}
                             onClick={() => craftable && handleCraft(itemId)}>
                            <div className="font-bold text-white mb-2">{getItemName(item, language)}</div>
                            <div className="text-sm text-gray-300">
                                {Object.entries(CRAFTING_RECIPES[itemId]).map(([resId, qty]) => (
                                    <div key={resId}>{getItemName(ITEMS[resId], language)}: {qty}</div>
                                ))}
                            </div>
                        </div>
                    );
                })}
             </div>
             <button onClick={() => setGameState(GameState.PLAYING)} className="mt-4 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">{t('close')}</button>
        </div>
    )
}

export default GameUI;